import type {
  CollectionAfterChangeHook,
  Config,
  Field,
  Payload,
  PayloadRequest,
  PluginsMap,
  TaskConfig,
} from 'payload'
import { fieldAffectsData } from 'payload/shared'

import {
  buildEventMail,
  getEventRegistrants,
} from '@pravahaone/payload-reservation/mail'
import { RESERVATION_PERMISSIONS } from '@pravahaone/payload-reservation/roles'
import {
  SCHEDULE_ISSUE_TASK,
  getSubscriptionOptions,
} from '@pravahaone/payload-subscription/options'
import { hasSideEffectsDisabled } from '@pravahaone/shared/payload'

import { createTranslatedLabel } from '../../translations/labels'
import { declareAccess } from './declare-access'

// Events as a newsletter source, where a site has the reservation and the
// subscription plugins and lists `events` among the collections that mail.
// Neither plugin knows the other: the platform gives the events their tags,
// their mail and a reminder to the subscribers who have not registered.
// Each plugin is reached through its light entries and the subscription
// plugin's task, so a site with one of them still type-checks this.

const EVENTS = 'events'
const SUBSCRIPTION_PLUGIN_SLUG = '@pravahaone/payload-subscription'

/** The task that reminds an event's tags' subscribers who have not registered. */
const REMIND_SUBSCRIBERS_TASK = 'remindEventSubscribers'

const DAY_MS = 24 * 60 * 60 * 1000

/** A listed collection, as the subscription plugin's options take it. */
type Listed = string | { slug: string }

const isEvents = (entry: Listed) =>
  (typeof entry === 'string' ? entry : entry.slug) === EVENTS

/**
 * Before the subscription plugin runs: a listed `events` is written as an
 * event mail and mailed only to subscribers who may read the event. A
 * site's own `toIssue` or `readersOnly` stays.
 */
export const registerEventMail = (plugins: PluginsMap): void => {
  const plugin = plugins[SUBSCRIPTION_PLUGIN_SLUG]
  const options = plugin?.options as { collections?: Listed[] } | undefined
  if (!plugin || !options?.collections?.some(isEvents)) return
  plugin.options = {
    ...options,
    collections: options.collections.map((entry) =>
      isEvents(entry)
        ? {
            readersOnly: true,
            toIssue: (
              doc: Record<string, unknown>,
              locale: string,
              { kind, payload }: { kind: string; payload: Payload },
            ) =>
              buildEventMail({
                event: doc as never,
                locale,
                payload,
                reminder: kind === 'reminder',
              }),
            ...(typeof entry === 'string' ? { slug: entry } : entry),
          }
        : entry,
    ),
  } as never
}

type EventDoc = {
  _status?: null | string
  cancelled?: boolean | null
  id: number | string
  newsletter?: {
    remindDaysBefore?: null | number
    visibility?: null | string
  } | null
  registrationOpen?: boolean | null
  startTime?: null | string
}

/**
 * Queue the reminder of a published event that asks for one, at its days
 * before the start, or now where that has passed. One job per event: a
 * later save supersedes the pending one, so a moved event or a changed
 * setting is reminded once, at the new time.
 */
const queueReminder: CollectionAfterChangeHook<EventDoc> = async ({
  doc,
  req,
}) => {
  const days = doc.newsletter?.remindDaysBefore
  if (doc._status !== 'published' || !days || !doc.startTime) return doc
  if (hasSideEffectsDisabled(req.context, 'newsletterSkip')) return doc
  await req.payload.jobs.queue({
    input: { id: String(doc.id) },
    overrideAccess: true,
    req,
    task: REMIND_SUBSCRIBERS_TASK,
    waitUntil: new Date(
      Math.max(Date.now(), new Date(doc.startTime).getTime() - days * DAY_MS),
    ),
  } as never)
  return doc
}

/**
 * The reminder job's work: queue the event's second send to its tags'
 * subscribers, less everyone who holds a registration that is not
 * cancelled. Skipped for an event that is no longer published, is
 * cancelled, has started, takes no registrations, shows on the web only or
 * asks for no reminder.
 */
const remindSubscribers = async (
  payload: Payload,
  id: string,
  req: PayloadRequest,
): Promise<'queued' | 'skipped'> => {
  const event = (await payload
    .findByID({
      collection: EVENTS as never,
      depth: 0,
      id,
      overrideAccess: true,
      req,
    })
    .catch(() => null)) as EventDoc | null
  if (
    event?._status !== 'published' ||
    event.cancelled ||
    event.registrationOpen === false ||
    event.newsletter?.visibility === 'web' ||
    !event.newsletter?.remindDaysBefore ||
    !event.startTime ||
    new Date(event.startTime).getTime() <= Date.now()
  ) {
    return 'skipped'
  }
  // The subscription plugin sends it once: a reminder already made, or
  // cancelled, is not made again.
  await payload.jobs.queue({
    input: {
      collection: EVENTS,
      except: await getEventRegistrants({ event: id, payload, req }),
      id,
      kind: 'reminder',
    },
    overrideAccess: true,
    req,
    task: SCHEDULE_ISSUE_TASK,
  } as never)
  return 'queued'
}

const remindSubscribersTask: TaskConfig<{
  input: { id: string }
  output: { result: string }
}> = {
  slug: REMIND_SUBSCRIBERS_TASK,
  inputSchema: [{ name: 'id', type: 'text', required: true }],
  outputSchema: [{ name: 'result', type: 'text' }],
  retries: 2,
  concurrency: {
    key: ({ input }) => `remind-subscribers:${input.id}`,
    supersedes: true,
  },
  handler: async ({ input, req }) => ({
    output: { result: await remindSubscribers(req.payload, input.id, req) },
  }),
}

const remindDaysBeforeField: Field = {
  name: 'remindDaysBefore',
  type: 'number',
  min: 1,
  label: createTranslatedLabel('core:subscription.events.remindDaysBefore'),
  admin: {
    description: createTranslatedLabel(
      'core:subscription.events.remindDaysBeforeDescription',
    ),
    step: 1,
  },
}

/**
 * The reminder job as a disabled plugin registers it: its slug stays a
 * value of the jobs' task column, and a run, queued before, reminds nobody.
 */
const idleRemindSubscribersTask: typeof remindSubscribersTask = {
  ...remindSubscribersTask,
  handler: () => ({ output: { result: 'skipped' } }),
}

/**
 * Once every plugin has run: where events mail, they gain the tags their
 * subscribers follow (the field the subscription plugin reads, unless the
 * site added it), the reminder setting in their newsletter group, the hook
 * that queues it, and its job; their read is declared narrowed. Where
 * either plugin is disabled, the fields and the job stay, so the schema is
 * the same, and no reminder is queued or sent.
 */
export const finalizeEventMail = (config: Config, disabled: boolean): void => {
  const options = getSubscriptionOptions(config)
  const listed = options.collections.find(
    ({ slug }) => (slug as string) === EVENTS,
  )
  if (!listed) return
  config.collections = config.collections?.map((collection) => {
    if (collection.slug !== EVENTS) return collection
    const hasTags = collection.fields.some(
      (field) => fieldAffectsData(field) && field.name === listed.tagsField,
    )
    const tags: Field = {
      name: listed.tagsField,
      type: 'relationship',
      relationTo: options.slugMap.tags,
      hasMany: true,
      admin: { position: 'sidebar' },
    }
    return {
      ...collection,
      // The tags just above the newsletter group, as a post has them.
      fields: collection.fields.flatMap((field) =>
        field.type === 'group' &&
        fieldAffectsData(field) &&
        field.name === 'newsletter'
          ? [
              ...(hasTags ? [] : [tags]),
              { ...field, fields: [...field.fields, remindDaysBeforeField] },
            ]
          : [field],
      ),
      hooks: disabled
        ? collection.hooks
        : {
            ...collection.hooks,
            afterChange: [
              ...(collection.hooks?.afterChange ?? []),
              queueReminder,
            ],
          },
    }
  })
  config.jobs = {
    ...config.jobs,
    tasks: [
      ...(config.jobs?.tasks ?? []),
      (disabled ? idleRemindSubscribersTask : remindSubscribersTask) as never,
    ],
  }
  // An email-only event is hidden from whoever reads events but does not
  // change them, as an email-only post is: the read is narrowed.
  const { checkInGuestsAt, manageBookings, manageEvents } =
    RESERVATION_PERMISSIONS
  declareAccess(config, {
    collections: {
      [EVENTS]: {
        read: {
          capabilities: [manageEvents, manageBookings, checkInGuestsAt],
          kind: 'narrowed',
        },
      },
    },
  })
}

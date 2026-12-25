import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { getMessagingOptions } from '@pravahaone/payload-messaging'

import config from '../../dev/event-mail.config'

/**
 * Events as a newsletter source under `pravaha()`, where the site has the
 * reservation and subscription plugins: the first publish mails the
 * event's tags' subscribers with its facts, an event a visitor may not
 * read reaches only those who may, and the reminder goes before the start
 * to the subscribers who have not registered.
 */

let payload: Payload
const stamp = `${Date.now()}`
const DAY_MS = 24 * 60 * 60 * 1000

/** A description of one paragraph. */
const words = (text: string) => ({
  root: {
    children: [
      {
        children: [{ format: 0, text, type: 'text', version: 1 }],
        direction: null,
        format: '',
        indent: 0,
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})

type Sent = { html: string; subject: string; to: string }

/** Run an issue's send against a mailer that keeps what it is given. */
const send = async (issueId: number | string): Promise<Sent[]> => {
  const mail = getMessagingOptions(payload).mail as {
    bulk?: unknown
    sender: { address?: string }
  }
  const { bulk } = mail
  const address = mail.sender.address
  mail.sender.address = 'news@example.com'
  const sent: Sent[] = []
  mail.bulk = {
    batchMax: 100,
    name: 'int',
    sendBatch: async ({ messages }: { messages: Sent[] }) => {
      sent.push(...messages)
      return { accepted: messages.map((message) => message.to) }
    },
  }
  try {
    const job = await payload.jobs.queue({
      input: { issueId: String(issueId) },
      overrideAccess: true,
      task: 'subscriptionSendIssue',
    } as never)
    await payload.jobs.runByID({ id: job.id, overrideAccess: true })
  } finally {
    mail.bulk = bulk
    mail.sender.address = address
  }
  return sent
}

const tag = async (name: string) =>
  payload.create({
    collection: 'tags',
    data: {
      newsletter: { frequency: 'immediate', subscribable: true },
      title: `${name} ${stamp}`,
    } as never,
    overrideAccess: true,
  })

const subscribe = async (
  name: string,
  tagId: number | string,
  extra: Record<string, unknown> = {},
) => {
  const email = `${name}-${stamp}@real.tld`
  await payload.create({
    collection: 'subscribers',
    data: {
      email,
      subscriptions: [{ status: 'subscribed', tag: tagId }],
      ...extra,
    } as never,
    overrideAccess: true,
  })
  return email
}

const account = async (name: string) =>
  payload.create({
    collection: 'users',
    data: {
      email: `${name}-${stamp}@real.tld`,
      name,
      password: 'int-test-password-1',
    } as never,
    overrideAccess: true,
  })

const event = async (
  name: string,
  tagId: number | string,
  startsInDays: number,
  data: Record<string, unknown> = {},
) => {
  const start = Date.now() + startsInDays * DAY_MS
  return payload.create({
    collection: 'events',
    data: {
      _status: 'published',
      description: words(`About ${name}.`),
      sessions: [
        {
          capacity: 20,
          endTime: new Date(start + 2 * 60 * 60 * 1000).toISOString(),
          startTime: new Date(start).toISOString(),
        },
      ],
      slug: `${name}-${stamp}`,
      tags: [tagId],
      title: `${name} ${stamp}`,
      venue: 'Main Hall',
      ...data,
    } as never,
    overrideAccess: true,
  })
}

const getIssues = async (eventId: number | string) =>
  (
    await payload.find({
      collection: 'issues',
      depth: 0,
      overrideAccess: true,
      where: { 'source.value': { equals: String(eventId) } },
    })
  ).docs

/** Run the reminder job, then the send it queued with the subscription plugin. */
const remind = async (jobId: number | string) => {
  await new Promise((resolve) => setTimeout(resolve, 5))
  await payload.jobs.runByID({ id: jobId, overrideAccess: true })
  const { docs } = await payload.find({
    collection: 'payload-jobs',
    depth: 0,
    overrideAccess: true,
    where: {
      and: [
        { taskSlug: { equals: 'subscriptionScheduleIssue' } },
        { completedAt: { exists: false } },
      ],
    },
  })
  for (const job of docs) {
    await payload.jobs.runByID({ id: job.id, overrideAccess: true })
  }
}

const getReminderJobs = async (eventId: number | string) =>
  (
    await payload.find({
      collection: 'payload-jobs',
      depth: 0,
      limit: 100,
      overrideAccess: true,
      where: {
        and: [
          { taskSlug: { equals: 'remindEventSubscribers' } },
          { completedAt: { exists: false } },
        ],
      },
    })
  ).docs.filter((job) => (job.input as { id?: string }).id === String(eventId))

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('an event as a newsletter source', () => {
  it('gives events the tags and the newsletter group with the reminder setting', () => {
    const events = payload.collections.events!.config
    const names = events.flattenedFields.map((field) => field.name)
    expect(names).toContain('tags')
    const group = events.flattenedFields.find(
      (field) => field.name === 'newsletter',
    ) as unknown as { fields: { name?: string }[] }
    expect(group.fields.map((field) => field.name)).toEqual(
      expect.arrayContaining([
        'sendOnPublish',
        'visibility',
        'remindDaysBefore',
      ]),
    )
  })

  it('mails its tag’s subscribers once, the facts above the description in each language', async () => {
    const topic = await tag('talks')
    const english = await subscribe('english', topic.id)
    const spanish = await subscribe('spanish', topic.id, {
      preferredLocale: 'es',
    })
    const talk = await event('talk', topic.id, 20)
    await payload.update({
      collection: 'events',
      data: { title: `talk ${stamp} again` } as never,
      id: talk.id,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'events',
      data: {
        _status: 'published',
        description: words('Sobre la charla.'),
        title: `charla ${stamp}`,
        venue: 'Sala Principal',
      } as never,
      id: talk.id,
      locale: 'es',
      overrideAccess: true,
    })
    const issues = await getIssues(talk.id)
    expect(issues.map((issue) => issue.kind)).toEqual(['publish'])

    const sent = await send(issues[0]!.id)
    expect(sent.map((mail) => mail.to).sort()).toEqual(
      [english, spanish].sort(),
    )
    const to = (email: string) => sent.find((mail) => mail.to === email)!
    const en = to(english).html
    expect(en).toMatch(/When: <\/strong>/)
    expect(en).toContain('UTC')
    expect(en).toContain('Main Hall')
    expect(en).toContain(`/en/events/talk-${stamp}`)
    expect(en).toContain('Register')
    expect(en.indexOf('Main Hall')).toBeLessThan(en.indexOf('About talk'))
    const es = to(spanish).html
    expect(es).toMatch(/Cuándo: <\/strong>/)
    expect(es).toContain('Sala Principal')
    expect(es).toContain(`/es/events/talk-${stamp}`)
    expect(es).toContain('Inscribirse')
    expect(es).toContain('Sobre la charla.')
  })

  it('mails nobody for an event that has already ended, and drops its issue', async () => {
    const topic = await tag('past')
    await subscribe('past-reader', topic.id)
    const past = await event('past', topic.id, -3)
    const issues = await getIssues(past.id)
    expect(issues.map((issue) => issue.kind)).toEqual(['publish'])

    expect(await send(issues[0]!.id)).toEqual([])
    expect(await getIssues(past.id)).toEqual([])
  })

  it('mails an event a visitor may not read only to the subscribers whose account may', async () => {
    const topic = await tag('members')
    const visitor = await subscribe('visitor', topic.id)
    const holder = await account('holder')
    const member = await subscribe('holder', topic.id, { account: holder.id })
    const meeting = await event('meeting', topic.id, 20, { membersOnly: true })
    const [issue] = await getIssues(meeting.id)

    const sent = await send(issue!.id)
    expect(sent.map((mail) => mail.to)).toEqual([member])
    expect(sent.map((mail) => mail.to)).not.toContain(visitor)
  })
})

describe('the reminder to subscribers who have not registered', () => {
  it('is queued for the days before the start, and moves with the event', async () => {
    const topic = await tag('moves')
    const fair = await event('fair', topic.id, 10, {
      newsletter: { remindDaysBefore: 3 },
    })
    const [queued] = await getReminderJobs(fair.id)
    const start = new Date(fair.startTime as string).getTime()
    expect(new Date(queued!.waitUntil as string).getTime()).toBe(
      start - 3 * DAY_MS,
    )

    const later = Date.now() + 12 * DAY_MS
    await payload.update({
      collection: 'events',
      data: {
        sessions: [
          {
            ...fair.sessions![0],
            endTime: new Date(later + 2 * 60 * 60 * 1000).toISOString(),
            startTime: new Date(later).toISOString(),
          },
        ],
      } as never,
      id: fair.id,
      overrideAccess: true,
    })
    const pending = await getReminderJobs(fair.id)
    expect(pending).toHaveLength(1)
    expect(new Date(pending[0]!.waitUntil as string).getTime()).toBe(
      later - 3 * DAY_MS,
    )
  })

  it('leaves out everyone registered, by account or by address, and goes once', async () => {
    const topic = await tag('reminded')
    const registered = await account('registered')
    await subscribe('registered', topic.id, { account: registered.id })
    const guest = await subscribe('guest', topic.id)
    const leaver = await account('leaver')
    const left = await subscribe('leaver', topic.id, { account: leaver.id })
    const waiting = await subscribe('waiting', topic.id)
    // Inside its reminder days already: the job is due now.
    const camp = await event('camp', topic.id, 2, {
      newsletter: { remindDaysBefore: 3, sendOnPublish: false },
    })
    const [session] = camp.sessions!
    const register = (data: Record<string, unknown>) =>
      payload.create({
        collection: 'registrations',
        context: { skipRegistrationMail: true },
        data: {
          event: camp.id,
          party: [],
          sessions: [
            {
              endTime: session!.endTime,
              session: session!.id,
              startTime: session!.startTime,
            },
          ],
          waiver: { accepted: true },
          ...data,
        } as never,
        overrideAccess: true,
      })
    await register({ customer: registered.id, status: 'confirmed' })
    await register({
      guest: { email: guest, name: 'Guest' },
      status: 'pending',
    })
    await register({ customer: leaver.id, status: 'cancelled' })

    const [job] = await getReminderJobs(camp.id)
    await remind(job!.id)
    const [reminder] = await getIssues(camp.id)
    expect(reminder?.kind).toBe('reminder')

    const sent = await send(reminder!.id)
    expect(sent.map((mail) => mail.to).sort()).toEqual([left, waiting].sort())
    expect(sent[0]!.subject).toBe(`Reminder: camp ${stamp}`)
    expect(sent[0]!.html).toContain('This event starts soon')

    // A second run of the same event finds the reminder sent.
    const again = await payload.jobs.queue({
      input: { id: String(camp.id) },
      overrideAccess: true,
      task: 'remindEventSubscribers',
    } as never)
    await remind(again.id)
    expect(await getIssues(camp.id)).toHaveLength(1)
  })

  it('is not sent for a canceled event', async () => {
    const topic = await tag('cancelled')
    await subscribe('cancelled', topic.id)
    const walk = await event('walk', topic.id, 2, {
      newsletter: { remindDaysBefore: 3, sendOnPublish: false },
    })
    await payload.update({
      collection: 'events',
      data: { cancelled: true } as never,
      id: walk.id,
      overrideAccess: true,
    })
    const [job] = await getReminderJobs(walk.id)
    await remind(job!.id)
    expect(await getIssues(walk.id)).toHaveLength(0)
  })

  it('waits for registration to open, where that is later than its days before', async () => {
    const topic = await tag('opens')
    const opensAt = new Date(Date.now() + 8 * DAY_MS).toISOString()
    const retreat = await event('retreat', topic.id, 10, {
      newsletter: { remindDaysBefore: 3 },
      registrationOpensAt: opensAt,
    })
    const [queued] = await getReminderJobs(retreat.id)
    expect(new Date(queued!.waitUntil as string).toISOString()).toBe(opensAt)
  })

  it('is not sent once registration has closed', async () => {
    const topic = await tag('closed')
    await subscribe('closed', topic.id)
    const talk = await event('closing-talk', topic.id, 2, {
      newsletter: { remindDaysBefore: 3, sendOnPublish: false },
      registrationClosesAt: new Date(Date.now() - 60_000).toISOString(),
    })
    const [job] = await getReminderJobs(talk.id)
    await remind(job!.id)
    expect(await getIssues(talk.id)).toHaveLength(0)
  })
})

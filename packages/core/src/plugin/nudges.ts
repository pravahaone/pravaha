import type { I18nClient } from '@payloadcms/translations'
import type { Config, Payload, User } from 'payload'

import { requirePravahaRegistry } from './registry'

/**
 * One thing the dashboard asks of whoever may act on it: a `required` nudge
 * stays until someone acts; a `step` of setting up shows done or not.
 */
export type AdminNudge = {
  details?: readonly string[]
  /** Whether the step is taken; a required nudge that is done is not shown. */
  done?: boolean
  /** Where to act, as a path inside the admin (`/collections/pages/3`). */
  href?: `/${string}`
  /** The nudge's id, unique among one source's nudges. */
  id: string
  kind: 'required' | 'step'
  title: string
}

/** What a source is handed: Payload, the person viewing, their language. */
export type AdminNudgeContext = {
  i18n: I18nClient
  payload: Payload
  user: User
}

/** A module's nudges: whom they are for, and what they say now. */
export type AdminNudgeSource = {
  /** Whether the person viewing may act on it; nobody else is asked. */
  for: (asker: Pick<AdminNudgeContext, 'payload' | 'user'>) => boolean
  nudges: (context: AdminNudgeContext) => Promise<readonly AdminNudge[]>
}

/** Adds a module's nudges under a name; a second registration replaces it. */
export const registerAdminNudges = (
  config: Config,
  name: string,
  source: AdminNudgeSource,
): Config => {
  requirePravahaRegistry(config).nudges.set(name, source)
  return config
}

/** Returns this person's nudges; a source that throws is logged and skipped. */
export const getAdminNudges = async (
  context: AdminNudgeContext,
): Promise<AdminNudge[]> => {
  const sources = [...requirePravahaRegistry(context.payload.config).nudges]
  const answered = await Promise.all(
    sources.map(async ([name, source]) => {
      if (!source.for(context)) return []
      try {
        return (await source.nudges(context)).map((nudge) => ({
          ...nudge,
          id: `${name}.${nudge.id}`,
        }))
      } catch (error) {
        context.payload.logger.error({
          err: error,
          msg: `dashboard: the ${name} nudges could not be read`,
        })
        return []
      }
    }),
  )
  return answered.flat()
}

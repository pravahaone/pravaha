import type { I18nClient } from '@payloadcms/translations'
import type { Config, Payload, User } from 'payload'

import { requirePravahaRegistry } from './registry'

/**
 * One thing the dashboard asks of whoever may act on it, as a member's
 * account nudges do: `required` stands until someone acts, `step` is a step
 * of setting the site up, shown done or not until every one is.
 */
export type AdminNudge = {
  details?: readonly string[]
  /** A step taken; a required nudge that is done is not shown. */
  done?: boolean
  /** Where to act, as a path inside the admin (`/collections/pages/3`). */
  href?: `/${string}`
  /** Unique among one source's nudges. */
  id: string
  kind: 'required' | 'step'
  title: string
}

/** What a source is handed: the running Payload, the person viewing and the panel's language. */
export type AdminNudgeContext = {
  i18n: I18nClient
  payload: Payload
  user: User
}

/** A module's nudges: whom they are for, and what they say now. */
export type AdminNudgeSource = {
  /** Whether the person viewing may act on what the source says; nobody else is asked. */
  for: (asker: Pick<AdminNudgeContext, 'payload' | 'user'>) => boolean
  nudges: (context: AdminNudgeContext) => Promise<readonly AdminNudge[]>
}

/**
 * Add a module's nudges to the dashboard, under a name unique to the
 * module; a name registered twice keeps the later source.
 */
export const registerAdminNudges = (
  config: Config,
  name: string,
  source: AdminNudgeSource,
): Config => {
  requirePravahaRegistry(config).nudges.set(name, source)
  return config
}

/** Every nudge for this person; a source that fails is logged and left out, never hiding another's. */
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

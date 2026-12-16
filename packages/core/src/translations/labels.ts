import type { LabelFunction } from 'payload'

import { translations, type CoreTranslationKeys } from './index'
import type { PluginDefaultTranslationsObject } from './types'

/** Returns a label or a description, read at render time. */
export const createTranslatedLabel =
  (key: CoreTranslationKeys) =>
  ({ t }: Pick<Parameters<LabelFunction>[0], 't'>): string =>
    t(key as never)

/**
 * Returns one string in every language, for a slot Payload takes as a record.
 */
export const buildStaticLabel = (
  pick: (file: PluginDefaultTranslationsObject) => string,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(translations).map(([language, { translations: file }]) => [
      language,
      pick(file),
    ]),
  )

/**
 * Returns a server component's read of the namespace, through the request's own
 * `i18n`: what `useTranslation()` gives a client component, for the Roles
 * view and the dashboard, which render on the server. The request's `t` is
 * typed to Payload's own keys; ours are merged into the same table at boot,
 * so the key is passed through as one of them.
 */
export const translateOnServer = (
  i18n: { t: (key: never, vars?: object) => string },
  key: CoreTranslationKeys,
  vars?: Record<string, number | string>,
): string => i18n.t(key as never, vars)

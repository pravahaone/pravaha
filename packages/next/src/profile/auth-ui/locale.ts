import {
  defineAuthLocale,
  type AuthLocale,
  type Localization,
} from '@better-auth-ui/core'

import type { ProfileMessages } from '@pravahaone/payload-profile/messages'

/**
 * The sign-in and security screens' strings as profile ships them: the
 * library's core messages and each plugin's, under `profile.authUI`, in
 * every platform locale.
 */
type AuthUIMessages = ProfileMessages['profile']['authUI']

/**
 * next-intl's messages are ICU (`{provider}`); the library interpolates
 * `{{provider}}`. Converted here so the message files stay ICU and every
 * locale check reads them as it reads the rest.
 */
const toLibrary = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replace(/\{(\w+)\}/g, '{{$1}}')
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, toLibrary(entry)]),
    )
  }
  return value
}

/**
 * The library's locale for one of the site's languages, built from
 * profile's messages: the core strings, and each plugin's keyed by the
 * plugin's id, which is how the library applies them.
 */
export const authLocaleFrom = (
  languageTag: string,
  messages: AuthUIMessages,
): AuthLocale =>
  defineAuthLocale({
    languageTag,
    localization: toLibrary(messages.core) as Localization,
    plugins: toLibrary(messages.plugins) as Record<
      string,
      Record<string, unknown>
    >,
  })

import {
  deepmerge,
  defaultAuthLocale,
  defineAuthLocale,
  matchAuthLocale,
  type AuthLocale,
  type DeepPartial,
  type Localization,
} from '@better-auth-ui/core'
import { getMessages } from 'next-intl/server'

import type { ProfileMessages } from '@pravahaone/payload-profile/messages'

/**
 * The sign-in and security screens' strings that profile words otherwise
 * than the library, and a site's own, under `profile.authUI`: the library's
 * core messages and each plugin's.
 */
type AuthUIMessages = ProfileMessages['profile']['authUI']

/** Upstream's translations of the screens, by language tag, the request's alone loaded. */
const PACKS: Record<string, () => Promise<AuthLocale>> = {
  'de-DE': () => import('@better-auth-ui/locales/de-DE').then((p) => p.deDE),
  'es-ES': () => import('@better-auth-ui/locales/es-ES').then((p) => p.esES),
  'fr-FR': () => import('@better-auth-ui/locales/fr-FR').then((p) => p.frFR),
  'pt-BR': () => import('@better-auth-ui/locales/pt-BR').then((p) => p.ptBR),
}

// The packs as the library's matcher takes them, before any is loaded.
const TAGS = Object.keys(PACKS).map((languageTag) => ({
  languageTag,
  localization: defaultAuthLocale.localization,
}))

/**
 * The library's strings for one of the site's languages: upstream's pack
 * where the library's matcher finds one, else its English.
 */
export const libraryLocaleFor = async (locale: string): Promise<AuthLocale> => {
  const { languageTag } = matchAuthLocale({
    fallback: defaultAuthLocale,
    requested: locale,
    supported: TAGS,
  })
  return PACKS[languageTag]?.() ?? defaultAuthLocale
}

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
 * The library's locale for one of the site's languages: the library's
 * strings for it, with profile's and the site's (`profile.authUI` of the
 * page's messages) over them, each plugin's keyed by the plugin's id, which
 * is how the library applies them.
 */
export const authLocaleFrom = (
  languageTag: string,
  library: AuthLocale,
  messages: Partial<AuthUIMessages> | undefined,
): AuthLocale =>
  defineAuthLocale({
    languageTag,
    localization: deepmerge<Localization>(
      library.localization,
      toLibrary(messages?.core ?? {}) as DeepPartial<Localization>,
    ),
    plugins: deepmerge(
      library.plugins ?? {},
      toLibrary(messages?.plugins ?? {}) as Record<
        string,
        Record<string, unknown>
      >,
    ),
  })

/**
 * The screens' locale for a request's language, resolved on the server and
 * handed to `AuthLocaleProvider` as plain data, as next-intl hands its
 * messages to its client provider, so the client never waits on a pack.
 */
export const authLocaleFor = async (locale: string): Promise<AuthLocale> => {
  const [library, messages] = await Promise.all([
    libraryLocaleFor(locale),
    getMessages({ locale }) as Promise<unknown> as Promise<ProfileMessages>,
  ])
  return authLocaleFrom(locale, library, messages.profile?.authUI)
}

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

/** The library's translations of the screens by language tag, loaded lazily. */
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
 * Returns the library's strings for one of the site's languages: the
 * library's pack where its matcher finds one, else its English.
 */
export const resolveLibraryAuthLocale = async (
  locale: string,
): Promise<AuthLocale> => {
  const { languageTag } = matchAuthLocale({
    fallback: defaultAuthLocale,
    requested: locale,
    supported: TAGS,
  })
  return PACKS[languageTag]?.() ?? defaultAuthLocale
}

/**
 * Converts next-intl's ICU placeholders (`{provider}`) to the library's
 * (`{{provider}}`), so the message files stay ICU and every locale check
 * reads them as it reads the rest.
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
 * Returns the library's locale for one of the site's languages: the
 * library's strings for it, with profile's and the site's (`profile.authUI`
 * of the page's messages) over them, each plugin's keyed by the plugin's
 * id, which is how the library applies them.
 */
export const mergeAuthLocale = (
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
 * Returns the screens' locale for a request's language, resolved on the
 * server and handed to `AuthLocaleProvider` as plain data, so the client
 * never waits on a pack.
 */
export const resolveAuthLocale = async (
  locale: string,
): Promise<AuthLocale> => {
  const [library, messages] = await Promise.all([
    resolveLibraryAuthLocale(locale),
    getMessages({ locale }) as Promise<unknown> as Promise<ProfileMessages>,
  ])
  return mergeAuthLocale(locale, library, messages.profile?.authUI)
}

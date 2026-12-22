import {
  defaultAuthLocale,
  localization,
  type AuthLocale,
} from '@better-auth-ui/core'
import { emailOtpPlugin } from '@better-auth-ui/core/plugins/email-otp'
import { lastLoginMethodPlugin } from '@better-auth-ui/core/plugins/last-login-method'
import { magicLinkPlugin } from '@better-auth-ui/core/plugins/magic-link'
import { passkeyPlugin } from '@better-auth-ui/core/plugins/passkey'
import { twoFactorPlugin } from '@better-auth-ui/core/plugins/two-factor'
import { deDE } from '@better-auth-ui/locales/de-DE'
import { esES } from '@better-auth-ui/locales/es-ES'
import { frFR } from '@better-auth-ui/locales/fr-FR'
import { ptBR } from '@better-auth-ui/locales/pt-BR'
import { describe, expect, it } from 'vitest'

import {
  getProfileMessages,
  type ProfileMessages,
} from '@pravahaone/payload-profile/messages'

import {
  mergeAuthLocale,
  resolveLibraryAuthLocale,
} from '../../src/profile/auth-ui/auth-locale'

const en = (await getProfileMessages('en')) as ProfileMessages
const es = (await getProfileMessages('es')) as ProfileMessages

const getKeys = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, entry]) =>
        getKeys(entry, `${prefix}${key}.`),
      )
    : [prefix.slice(0, -1)]

const PLUGINS = [
  emailOtpPlugin,
  lastLoginMethodPlugin,
  magicLinkPlugin,
  passkeyPlugin,
  twoFactorPlugin,
]

/** Every string the screens read: the core's and each plugin's profile runs, under its id. */
const screenKeys = (locale: Pick<AuthLocale, 'localization' | 'plugins'>) =>
  [
    ...getKeys(locale.localization),
    ...PLUGINS.flatMap((plugin) =>
      getKeys(locale.plugins?.[plugin.id], `plugins.${plugin.id}.`),
    ),
  ].sort()

const LIBRARY = screenKeys({
  localization,
  plugins: Object.fromEntries(
    PLUGINS.map((plugin) => [plugin.id, plugin().localization]),
  ),
})

describe('the sign-in screens’ strings', () => {
  it('that profile words itself are strings the library has', () => {
    const own = [
      ...getKeys(en.profile.authUI.core),
      ...getKeys(en.profile.authUI.plugins, 'plugins.'),
    ]
    expect(own.length).toBeGreaterThan(0)
    expect(own.filter((key) => !LIBRARY.includes(key))).toEqual([])
    expect(getKeys(es.profile.authUI).sort()).toEqual(
      getKeys(en.profile.authUI).sort(),
    )
  })

  it('are in every upstream pack, each of them', () => {
    for (const pack of [deDE, esES, frFR, ptBR]) {
      expect(screenKeys(pack), pack.languageTag).toEqual(LIBRARY)
    }
  })

  it('come from the pack the library’s matcher picks for the page', async () => {
    expect(await resolveLibraryAuthLocale('en')).toBe(defaultAuthLocale)
    expect(await resolveLibraryAuthLocale('bn')).toBe(defaultAuthLocale)
    expect((await resolveLibraryAuthLocale('es')).languageTag).toBe('es-ES')
    expect(await resolveLibraryAuthLocale('es-MX')).toBe(
      await resolveLibraryAuthLocale('es'),
    )
    expect((await resolveLibraryAuthLocale('de-AT')).languageTag).toBe('de-DE')
  })

  it('take profile’s and the site’s wording over the pack’s, with the library’s placeholders', async () => {
    const locale = mergeAuthLocale('es', await resolveLibraryAuthLocale('es'), {
      ...es.profile.authUI,
      core: {
        ...es.profile.authUI.core,
        auth: { ...es.profile.authUI.core.auth, signUp: 'Crear cuenta' },
      },
    })
    expect(locale.localization.auth.signUp).toBe('Crear cuenta')
    expect(locale.localization.auth.continueWith).toBe(
      esES.localization.auth.continueWith,
    )
    expect(locale.localization.auth.continueWith).toContain('{{provider}}')
    expect(
      (locale.plugins!.twoFactor as { emailedCode: string }).emailedCode,
    ).toBe(es.profile.authUI.plugins.twoFactor.emailedCode)
  })

  it('are plain data the server can hand to a client component', async () => {
    const locale = mergeAuthLocale(
      'es',
      await resolveLibraryAuthLocale('es'),
      es.profile.authUI,
    )
    expect(JSON.parse(JSON.stringify(locale))).toEqual(locale)
  })

  it('are the library’s English where nothing else is given', () => {
    const locale = mergeAuthLocale('bn', defaultAuthLocale, undefined)
    expect(locale.localization).toEqual(localization)
  })
})

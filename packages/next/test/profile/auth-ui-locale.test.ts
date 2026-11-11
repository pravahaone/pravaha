import { localization } from '@better-auth-ui/core'
import { emailOtpPlugin } from '@better-auth-ui/core/plugins/email-otp'
import { lastLoginMethodPlugin } from '@better-auth-ui/core/plugins/last-login-method'
import { magicLinkPlugin } from '@better-auth-ui/core/plugins/magic-link'
import { passkeyPlugin } from '@better-auth-ui/core/plugins/passkey'
import { twoFactorPlugin } from '@better-auth-ui/core/plugins/two-factor'
import { describe, expect, it } from 'vitest'

import {
  profileMessages,
  type ProfileMessages,
} from '@pravahaone/payload-profile/messages'

import { authLocaleFrom } from '../../src/profile/auth-ui/locale'

const en = (await profileMessages('en')) as ProfileMessages

const keysOf = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, entry]) =>
        keysOf(entry, `${prefix}${key}.`),
      )
    : [prefix.slice(0, -1)]

const PLUGINS = [
  emailOtpPlugin,
  lastLoginMethodPlugin,
  magicLinkPlugin,
  passkeyPlugin,
  twoFactorPlugin,
]

describe('the sign-in screens’ strings', () => {
  it('carry every core string the library has, and no other', () => {
    expect(keysOf(en.profile.authUI.core).sort()).toEqual(
      keysOf(localization).sort(),
    )
  })

  it('carry every string of each plugin profile runs, under its id', () => {
    for (const plugin of PLUGINS) {
      const shipped = (en.profile.authUI.plugins as Record<string, unknown>)[
        plugin.id
      ]
      expect(keysOf(shipped).sort(), plugin.id).toEqual(
        keysOf(plugin().localization).sort(),
      )
    }
    expect(Object.keys(en.profile.authUI.plugins).sort()).toEqual(
      PLUGINS.map((plugin) => plugin.id).sort(),
    )
  })

  it('reach the library with its placeholders', () => {
    const locale = authLocaleFrom('en', en.profile.authUI)
    expect(locale.localization.auth.continueWith).toBe(
      localization.auth.continueWith,
    )
    expect(locale.localization.auth.continueWith).toContain('{{provider}}')
    expect(
      (locale.plugins?.emailOtp as { codeSentTo: string }).codeSentTo,
    ).toBe(emailOtpPlugin().localization.codeSentTo)
  })
})

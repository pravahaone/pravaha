import { defaultAuthLocale } from '@better-auth-ui/core'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  getProfileMessages,
  type ProfileMessages,
} from '@pravahaone/payload-profile/messages'

import { mergeAuthLocale } from '../../src/profile/auth-ui/auth-locale'
import { AuthLocaleProvider } from '../../src/profile/auth-ui/auth-locale-provider'
import { AuthErrorClient } from '../../src/profile/auth/auth-error-client'

const en = (await getProfileMessages('en')) as AbstractIntlMessages
const authLocale = mergeAuthLocale(
  'en',
  defaultAuthLocale,
  (en as unknown as ProfileMessages).profile.authUI,
)

const draw = (code: string) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AuthLocaleProvider locale={authLocale}>
        <AuthErrorClient code={code} locale="en" />
      </AuthLocaleProvider>
    </NextIntlClientProvider>,
  )

describe('the page a refused sign-in lands on', () => {
  it('tells an account that signs in with two factors how, and where to set a password', () => {
    const html = draw('SIGN_IN_NEEDS_TWO_FACTORS')

    expect(html).toContain(
      'This account signs in with its passkey, or with its password and the code from its authenticator app.',
    )
    expect(html).toMatch(
      /<a[^>]*href="\/en\/login\/forgot-password"[^>]*>Forgot password\?<\/a>/,
    )
    expect(html).toMatch(/<a[^>]*href="\/en\/login\/sign-in"/)
  })

  it('words a link conflict with the sentence the library has', () => {
    for (const code of [
      'account_already_linked_to_different_user',
      'email_does_not_match',
    ])
      expect(draw(code)).toContain(
        authLocale.localization.auth.callbackAccountLinkConflictDescription,
      )
  })

  it("points a member's own account not yet connected to the Security tab", () => {
    expect(draw('account_not_linked')).toContain('Security tab')
  })

  it("still words the profile plugin's own codes by its messages", () => {
    expect(draw('TWO_FACTOR_RESET_INVALID')).not.toContain(
      authLocale.localization.auth.callbackGenericErrorDescription,
    )
    expect(draw('EMAIL_CLAIMED_BY_ANOTHER_PROFILE')).toContain(
      'This email address is already on an account here.',
    )
  })

  it("words a code the library knows in the library's words", () => {
    const html = draw('state_mismatch')
    expect(html).toContain(authLocale.localization.auth.callbackFailedTitle)
    expect(html).toContain(
      authLocale.localization.auth.callbackFailedDescription,
    )
    expect(html).not.toContain(
      authLocale.localization.auth.callbackGenericErrorDescription,
    )
    expect(html).not.toContain('Something went wrong signing you in')
  })

  it('offers only the way back for any other refusal', () => {
    expect(draw('email_not_found')).not.toContain('forgot-password')
  })
})

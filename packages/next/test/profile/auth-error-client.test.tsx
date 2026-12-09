import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { profileMessages } from '@pravahaone/payload-profile/messages'

import { AuthErrorClient } from '../../src/profile/auth/auth-error-client'

const en = (await profileMessages('en')) as AbstractIntlMessages

const draw = (code: string) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AuthErrorClient code={code} locale="en" />
    </NextIntlClientProvider>,
  )

describe('the page a refused sign-in lands on', () => {
  it('tells an account that signs in with two factors how, and where to set a password', () => {
    const html = draw('SIGN_IN_NEEDS_TWO_FACTORS')

    expect(html).toContain(
      'This account signs in with a password and a code, or with a passkey.',
    )
    expect(html).toMatch(
      /<a[^>]*href="\/en\/login\/forgot-password"[^>]*>Forgot password\?<\/a>/,
    )
    expect(html).toMatch(/<a[^>]*href="\/en\/login\/sign-in"/)
  })

  it('tells a person whose address has an account not linked to the provider what to do', () => {
    const html = draw('account_not_linked')
    expect(html).toContain('not connected to this sign-in yet')
    expect(html).toContain('Security tab')
  })

  it('offers only the way back for any other refusal', () => {
    expect(draw('email_not_found')).not.toContain('forgot-password')
  })
})

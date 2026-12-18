import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { SignInLinkPage } from '../../src/views/auth/sign-in-link'

const describeSignInLink = vi.fn()

vi.mock('@pravahaone/payload-profile/auth', () => ({
  describeSignInLink: (...args: unknown[]) => describeSignInLink(...args),
}))

vi.mock('../../src/views/shared/site', () => ({
  requireLocale: async (_config: unknown, locale: string) => locale,
  createMetadataGenerator: () => async () => ({}),
  loadPayload: async () => ({}),
  getSearchParam: (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? null,
}))

const en = await getProfileMessages('en')

vi.mock('next-intl/server', () => ({
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({
      locale: 'en',
      messages: en as never,
      namespace,
    } as never),
}))

const ACTION = 'https://site.test/api/auth/magic-link/verify'

const draw = async (query: Record<string, string>) =>
  renderToStaticMarkup(
    await SignInLinkPage({
      config: {} as never,
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve(query),
    }),
  )

describe('the page a sign-in mail opens', () => {
  it('says who asked to sign in, and signs in only on a press', async () => {
    describeSignInLink.mockResolvedValueOnce({
      action: ACTION,
      email: 'pat@example.test',
      signsUp: false,
    })
    const html = await draw({
      callbackURL: '/en/account',
      errorCallbackURL: '/en/auth/error',
      newUserCallbackURL: '/en/welcome',
      token: 'abc',
    })

    expect(html).toContain('<h1')
    expect(html).toContain('You asked to sign in with pat@example.test.')
    expect(html).toContain(
      'If you continue, you will be signed in on this device.',
    )
    expect(html).toContain('If you did not ask for this, do nothing.')
    // A form a person submits; a scanner that fetches the page sends nothing.
    expect(html).toMatch(
      /<form[^>]*action="https:\/\/site\.test\/api\/auth\/magic-link\/verify"/,
    )
    expect(html).toMatch(/<form[^>]*method="get"/)
    expect(html).toContain('name="token" value="abc"')
    expect(html).toContain('name="callbackURL" value="/en/account"')
    expect(html).toContain('name="errorCallbackURL" value="/en/auth/error"')
    expect(html).toContain('name="newUserCallbackURL" value="/en/welcome"')
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Yes, sign me in<\/button>/,
    )
    expect(html).not.toMatch(/<a [^>]*magic-link/)
  })

  it('says who asked to sign up, for an address with no account', async () => {
    describeSignInLink.mockResolvedValueOnce({
      action: ACTION,
      email: 'new@example.test',
      signsUp: true,
    })
    const html = await draw({ token: 'abc' })

    expect(html).toContain('You asked to sign up with new@example.test.')
    expect(html).not.toContain('name="callbackURL"')
  })

  it('offers nothing to press for a link that is not live', async () => {
    describeSignInLink.mockResolvedValueOnce(undefined)
    const html = await draw({ token: 'stale' })

    expect(html).toContain('That link is no longer valid.')
    expect(html).toContain('Back to the site')
    expect(html).not.toContain('<form')
    expect(await draw({})).not.toContain('<form')
  })
})

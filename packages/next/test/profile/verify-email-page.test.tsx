import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { VerifyEmailPage } from '../../src/views/auth/verify-email'

const describeEmailVerification = vi.fn()

vi.mock('@pravahaone/payload-profile/auth', () => ({
  describeEmailVerification: (...args: unknown[]) =>
    describeEmailVerification(...args),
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

const draw = async (query: Record<string, string>) =>
  renderToStaticMarkup(
    await VerifyEmailPage({
      config: {} as never,
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve(query),
    }),
  )

describe('the page a verification mail opens', () => {
  it('says what confirming a new account’s address does, and verifies only on a press', async () => {
    describeEmailVerification.mockResolvedValueOnce({
      action: 'https://site.test/api/auth/verify-email',
      email: 'pat@example.test',
    })

    const html = await draw({
      callbackURL: 'https://site.test/en/account',
      token: 'a.b.c',
    })

    expect(html).toContain(
      'The account with pat@example.test is waiting for this address to be confirmed.',
    )
    expect(html).toContain(
      'Earlier donations, registrations and orders made with it will appear in that account.',
    )
    expect(html).toContain('do nothing')
    // A form a person submits; a scanner that fetches the page sends nothing.
    expect(html).toMatch(
      /<form[^>]*action="https:\/\/site\.test\/api\/auth\/verify-email"[^>]*method="get"|<form[^>]*method="get"[^>]*action="https:\/\/site\.test\/api\/auth\/verify-email"/,
    )
    expect(html).toContain('name="token" value="a.b.c"')
    expect(html).toContain(
      'name="callbackURL" value="https://site.test/en/account"',
    )
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Yes, confirm this address<\/button>/,
    )
    expect(html).not.toMatch(/<a [^>]*verify-email/)
  })

  it('names who asked for a change of address', async () => {
    describeEmailVerification.mockResolvedValueOnce({
      action: '/api/auth/verify-email',
      email: 'pat@example.test',
      requester: 's•••@example.test',
    })

    const html = await draw({ token: 'a.b.c' })

    expect(html).toContain(
      'The account s•••@example.test asked to make pat@example.test its sign-in address.',
    )
  })

  it('offers nothing to press for a link that is not live', async () => {
    describeEmailVerification.mockResolvedValueOnce(undefined)

    const html = await draw({ token: 'stale' })

    expect(html).toContain('That link is no longer valid.')
    expect(html).not.toContain('<form')
    expect(await draw({})).not.toContain('<form')
  })
})

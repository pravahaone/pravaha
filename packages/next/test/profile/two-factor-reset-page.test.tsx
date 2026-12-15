import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { TwoFactorResetPage } from '../../src/views/auth/two-factor-reset'

const describeTwoFactorReset = vi.fn()

vi.mock('@pravahaone/payload-profile/auth', () => ({
  describeTwoFactorReset: (...args: unknown[]) =>
    describeTwoFactorReset(...args),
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

const ACTION = 'https://site.test/api/auth/two-factor/reset'

const draw = async (query: Record<string, string>) =>
  renderToStaticMarkup(
    await TwoFactorResetPage({
      config: {} as never,
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve(query),
    }),
  )

/** The form's opening tag, whatever order its attributes come in. */
const formTag = (html: string) => html.match(/<form[^>]*>/)?.[0] ?? ''

describe('the page a mailed reset of two-step verification opens', () => {
  it('starts the wait only on a press, with a form that posts the token', async () => {
    describeTwoFactorReset.mockResolvedValueOnce({
      action: ACTION,
      days: 7,
      started: false,
    })

    const html = await draw({ token: 'a-token' })

    expect(html).toContain('A wait of 7 days starts')
    expect(html).toContain('do nothing')
    // A form a person submits; a scanner that fetches the page sends nothing.
    expect(formTag(html)).toContain(`action="${ACTION}"`)
    expect(formTag(html)).toContain('method="post"')
    expect(html).toContain('name="token" value="a-token"')
    expect(html).not.toContain('name="cancel"')
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Start the reset<\/button>/,
    )
    expect(html).not.toMatch(/<a [^>]*two-factor/)
  })

  it('offers to remove the app once the wait has started', async () => {
    describeTwoFactorReset.mockResolvedValueOnce({
      action: ACTION,
      days: 7,
      started: true,
    })

    const html = await draw({ token: 'a-token' })

    expect(html).toContain('Once 7 days have passed since it started')
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Remove the authenticator app<\/button>/,
    )
  })

  it('cancels only on a press, and posts that it cancels', async () => {
    describeTwoFactorReset.mockResolvedValueOnce({
      action: ACTION,
      days: 7,
      started: true,
    })

    const html = await draw({ cancel: '1', token: 'a-token' })

    expect(formTag(html)).toContain('method="post"')
    expect(html).toContain('name="cancel" value="1"')
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Cancel the reset<\/button>/,
    )
  })

  it('offers nothing to press for a link that is not live', async () => {
    describeTwoFactorReset.mockResolvedValueOnce(undefined)

    const html = await draw({ token: 'stale' })

    expect(html).toContain('This reset link is no longer valid.')
    expect(html).not.toContain('<form')
    expect(await draw({})).not.toContain('<form')
  })
})

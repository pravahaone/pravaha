import type { ReactElement } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { AccountDeleteAccountWithDonationsPage } from '../../src/views/donation/account-donations-page'
import { DonatePage } from '../../src/views/donation/donate'

/** A site that keeps a member's donations at `/me/giving` (`accountPath`). */
const ACCOUNT_PATH = '/me/giving'

vi.mock('@pravahaone/payload-donation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pravahaone/payload-donation')>()),
  getDonationOptions: () => ({
    accountPath: '/me/giving',
    currency: 'USD',
    letter: { fonts: undefined },
    presetAmounts: [10, 25, 50, 100],
  }),
}))
vi.mock('@pravahaone/payload-profile/options', () => ({
  getProfileOptions: () => ({ recovery: { eraseAfterWindow: false } }),
}))
vi.mock('../../src/views/shared/site', () => ({
  createMetadataGenerator: () => () => ({}),
  getReader: async () => ({ payload: {}, user: { id: 7 } }),
  loadPravahaConfig: async () => ({ site: { defaultLocale: 'en' } }),
  requireLocale: async () => 'en',
}))
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('frequency=monthly'),
}))
vi.mock('@tanstack/react-query', async (actual) => ({
  ...(await actual<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: () => undefined }),
}))
const running = {
  data: [
    { amount: 2500, currency: 'USD', interval: 'month', status: 'active' },
  ],
}
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useDonationLocations: () => ({ data: [] }),
  useRecurringDonations: () => running,
  useWaysToDonate: () => ({ data: undefined }),
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({
    isLoading: false,
    refresh: vi.fn(),
    user: { id: 7 },
  }),
}))
vi.mock('@pravahaone/next/payment', () => ({
  PaymentReportForm: () => null,
  ReportedDonations: () => null,
}))
vi.mock('@pravahaone/next/profile', () => ({
  DeleteAccountClient: () => <form>closing</form>,
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

const args = {
  config: Promise.resolve({}) as never,
  params: Promise.resolve({ locale: 'en' }),
  searchParams: Promise.resolve({}),
} as never

const draw = (page: ReactElement) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {page}
    </NextIntlClientProvider>,
  )

/**
 * The address of the "Manage your recurring donation" link, which must be on
 * the page.
 */
const manageHref = (html: string) => {
  const link =
    /<a[^>]*href="([^"]*)"[^>]*>Manage your recurring donation<\/a>/.exec(html)
  expect(link, 'the page has the Manage link').not.toBeNull()
  return link![1]
}

describe('the "Manage your recurring donation" links, on a site that sets accountPath', () => {
  it('on the page that closes the account, go to the site’s donations page', async () => {
    const html = draw(await AccountDeleteAccountWithDonationsPage(args))
    expect(manageHref(html)).toBe(`/en${ACCOUNT_PATH}`)
  })

  it('on the donate page, go to the site’s donations page', async () => {
    const html = draw(await DonatePage(args))
    expect(manageHref(html)).toBe(`/en${ACCOUNT_PATH}`)
  })
})

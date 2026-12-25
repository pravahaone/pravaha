import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { DonateClient } from '../../src/donation/donate-client'

/**
 * What the ways-to-donate endpoint answers; nothing read unless a test says.
 */
const said = vi.hoisted(() => ({ data: undefined as unknown }))

vi.mock('next/navigation', () => ({
  useParams: () => ({ locale: 'en' }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-query', async (actual) => ({
  ...(await actual<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: () => undefined }),
}))
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useDonationLocations: () => ({ data: [] }),
  useRecurringDonations: () => ({ data: [] }),
  useWaysToDonate: () => said,
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: null }),
}))
vi.mock('@pravahaone/next/payment', () => ({
  ReportedDonations: () => null,
  PaymentReportForm: () => null,
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

/**
 * The donate page's card form, on a site that takes donations in `currency`.
 */
const draw = (currency: string, presetAmounts: readonly number[]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <DonateClient
        accountPath="/account/donations"
        currency={currency}
        locale="en"
        presetAmounts={presetAmounts}
      />
    </NextIntlClientProvider>,
  )

/** The amounts offered as buttons in the amount's group, the one pressed marked. */
const offered = (html: string) => {
  const group =
    /aria-label="Donation amount"[^>]*>(.*?)<\/div>/.exec(html)?.[1] ?? ''
  return [
    ...group.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)</g),
  ].map(
    ([, pressed, label]) => `${label}${pressed === 'true' ? ' (chosen)' : ''}`,
  )
}

describe('the amounts the donate page offers', () => {
  it("are the site's own, in whole units of its currency, the second chosen", () => {
    expect(offered(draw('inr', [500, 1000, 2500]))).toEqual([
      '₹500',
      '₹1,000 (chosen)',
      '₹2,500',
    ])
  })

  it('are the default four where the site names none of its own', () => {
    expect(offered(draw('usd', [25, 50, 100, 250]))).toEqual([
      '$25',
      '$50 (chosen)',
      '$100',
      '$250',
    ])
  })
})

describe('the words of the card form', () => {
  it('name the act "donate": the heading, how often and the button', () => {
    const html = draw('usd', [25, 50, 100, 250])
    expect(html).toContain('Donate by card or bank account')
    expect(html).toContain('Donation frequency')
    expect(html).toContain('Donate $50')
    expect(html).not.toMatch(/\bGiv(e|ing)\b/)
  })
})

describe('the fee a donor may cover', () => {
  /** The endpoint's answer, with the plugin's `processingFee` resolved. */
  const answer = (processingFee: unknown) => ({
    introduction: null,
    processingFee,
    statement: null,
    ways: [],
  })

  it('is offered on the chosen $50 at the rates the plugin gives', () => {
    said.data = answer({ fixed: 30, percent: 2.2, recurringPercent: 0.7 })
    try {
      expect(draw('usd', [25, 50, 100, 250])).toContain(
        'Add $1.44 to cover the card processing fee',
      )
    } finally {
      said.data = undefined
    }
  })

  it('is not offered where the plugin’s option is false', () => {
    said.data = answer(null)
    try {
      expect(draw('usd', [25, 50, 100, 250])).not.toContain(
        'cover the card processing fee',
      )
    } finally {
      said.data = undefined
    }
  })
})

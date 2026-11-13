import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { DonationRow } from '@pravahaone/payload-donation/api'
import { donationMessages } from '@pravahaone/payload-donation/messages'

import { DonationsSection } from '../../src/donation/donations-section'

const rows = vi.hoisted(() => ({ donations: [] as unknown[] }))

vi.mock('@tanstack/react-query', () => ({
  useMutation: () => ({ isError: false, isPending: false, mutate: vi.fn() }),
}))
vi.mock('@pravahaone/core/react', () => ({
  useReaderZone: (zone: string) => zone,
}))
vi.mock('@pravahaone/next/payment', () => ({ ReportedGifts: () => null }))
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useDonations: () => ({ data: rows.donations }),
  useLetterIdentities: () => ({ data: null }),
  useSiteName: () => ({ data: 'Example Organization' }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  useOpenPaymentReports: () => [],
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: { id: 7, name: 'A Donor' } }),
}))

const en = (await donationMessages('en')) as AbstractIntlMessages

const gift = (id: number, over: Partial<DonationRow>): DonationRow => ({
  amount: 1000,
  currency: 'usd',
  donatedAt: '2026-06-01T12:00:00.000Z',
  id,
  method: 'card',
  status: 'completed',
  ...over,
})

/** The account's donations as the page lists them, one line per gift, then the year's total. */
const draw = (donations: DonationRow[]): string[] => {
  rows.donations = donations
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <DonationsSection defaultLocale="en" />
    </NextIntlClientProvider>,
  ).split(/<li|<\/ul>/)
}

describe('a donor’s donations on the account page', () => {
  it('counts a gift for what stands of it, and says what was refunded', () => {
    const [, whole, part, total] = draw([
      gift(1, {}),
      gift(2, { refundedAmount: 200 }),
    ])
    expect(whole).not.toContain('refunded')
    expect(part).toContain('of which $2.00 refunded')
    expect(part).toContain('$10.00')
    expect(part).toContain('Download receipt')
    expect(total).toContain('Total: $18.00')
  })

  it('leaves a refunded or a disputed gift out of the year, labeled, with no receipt', () => {
    const [, refunded, disputed, , total] = draw([
      gift(1, { refundedAmount: 1000, status: 'refunded' }),
      gift(2, { status: 'disputed' }),
      gift(3, {}),
    ])
    expect(refunded).toContain('Refunded')
    expect(disputed).toContain('Disputed')
    for (const line of [refunded, disputed]) {
      expect(line).not.toContain('Download receipt')
    }
    expect(total).toContain('Total: $10.00')
  })

  it('counts a gift won back in the year it was given, however much later its dispute closes', () => {
    const given = { donatedAt: '2026-12-30T12:00:00.000Z' }
    vi.useFakeTimers({ now: Date.UTC(2027, 1, 10), toFake: ['Date'] })
    try {
      const open = draw([
        gift(1, { ...given, status: 'disputed' }),
        gift(2, {}),
      ])
      expect(open.at(-1)).toContain('Total: $10.00')

      const won = draw([gift(1, given), gift(2, {})])
      expect(won[0]).toContain('>2026</h3>')
      expect(won[0]).toContain('Download 2026 letter')
      expect(won.at(-1)).toContain('Total: $20.00')
      expect(won.join('')).not.toContain('2027')
    } finally {
      vi.useRealTimers()
    }
  })
})

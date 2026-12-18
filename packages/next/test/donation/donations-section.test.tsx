import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type {
  DonationRow,
  fetchIssuersByLocation,
} from '@pravahaone/payload-donation/api'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { DonationsSection } from '../../src/donation/donations-section'

const rows = vi.hoisted(() => ({
  donations: [] as unknown[],
  identities: null as unknown,
}))

vi.mock('@tanstack/react-query', () => ({
  useMutation: () => ({ isError: false, isPending: false, mutate: vi.fn() }),
}))
vi.mock('@pravahaone/core/react', () => ({
  useReaderZone: (zone: string) => zone,
}))
vi.mock('@pravahaone/next/payment', () => ({ ReportedDonations: () => null }))
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useDonations: () => ({ data: rows.donations }),
  useLetterIdentities: () => ({ data: rows.identities }),
  useSiteName: () => ({ data: 'Example Organization' }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  useOpenPaymentReports: () => [],
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: { id: 7, name: 'A Donor' } }),
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

const donation = (id: number, over: Partial<DonationRow>): DonationRow => ({
  amount: 1000,
  currency: 'usd',
  donatedAt: '2026-06-01T12:00:00.000Z',
  id,
  method: 'card',
  status: 'completed',
  ...over,
})

type LetterIdentities = NonNullable<
  Awaited<ReturnType<typeof fetchIssuersByLocation>>
>

/** A legal entity as the identities read gives it. */
const entity = (id: string, legalName: string) => ({
  acknowledgment: null,
  id,
  legalName,
  signatoryName: null,
  signatoryTitle: null,
  taxId: null,
})

/**
 * Two locations of two legal entities: the main one's donations are Example
 * Organization's, the second's Example Foundation's.
 */
const twoEntities: LetterIdentities = {
  entities: [
    entity('5', 'Example Organization'),
    entity('6', 'Example Foundation'),
  ],
  fallbackEntity: '5',
  locations: [
    { entity: '5', id: '1', name: 'Main Hall' },
    { entity: '6', id: '2', name: 'Side Hall' },
  ],
}

/** The account's donations as the page lists them, one line per donation, then the year's total. */
const draw = (
  donations: DonationRow[],
  identities: LetterIdentities | null = twoEntities,
): string[] => {
  rows.donations = donations
  rows.identities = identities
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <DonationsSection defaultLocale="en" siteUrl="https://example.org" />
    </NextIntlClientProvider>,
  ).split(/<li|<\/ul>/)
}

describe('a donor’s donations on the account page', () => {
  it('counts a donation for what stands of it, and says what was refunded', () => {
    const [, whole, part, total] = draw([
      donation(1, {}),
      donation(2, { refundedAmount: 200 }),
    ])
    expect(whole).not.toContain('refunded')
    expect(part).toContain('of which $2.00 refunded')
    expect(part).toContain('$10.00')
    expect(part).toContain('Download receipt')
    expect(total).toContain('Total: $18.00')
  })

  it('leaves a refunded or a disputed donation out of the year, labeled, with no receipt', () => {
    const [, refunded, disputed, , total] = draw([
      donation(1, { refundedAmount: 1000, status: 'refunded' }),
      donation(2, { status: 'disputed' }),
      donation(3, {}),
    ])
    expect(refunded).toContain('Refunded')
    expect(disputed).toContain('Disputed')
    for (const line of [refunded, disputed]) {
      expect(line).not.toContain('Download receipt')
    }
    expect(total).toContain('Total: $10.00')
  })

  it('counts a donation won back in the year it was made, however much later its dispute closes', () => {
    const given = { donatedAt: '2026-12-30T12:00:00.000Z' }
    vi.useFakeTimers({ now: Date.UTC(2027, 1, 10), toFake: ['Date'] })
    try {
      const open = draw([
        donation(1, { ...given, status: 'disputed' }),
        donation(2, {}),
      ])
      expect(open.at(-1)).toContain('Total: $10.00')

      const won = draw([donation(1, given), donation(2, {})])
      expect(won[0]).toContain('>2026</h3>')
      expect(won[0]).toContain('Download 2026 letter')
      expect(won.at(-1)).toContain('Total: $20.00')
      expect(won.join('')).not.toContain('2027')
    } finally {
      vi.useRealTimers()
    }
  })

  it('offers one letter per legal entity, by the rule the letter’s code counts by', () => {
    const [year = ''] = draw([
      // Entered on the donation, and the main location's: one letter.
      donation(1, { receiptingEntity: 5 }),
      donation(2, { location: 1 }),
      donation(3, {}),
      donation(4, { location: 2 }),
      // Received by a donor-advised fund: in no letter of ours.
      donation(5, { location: 2, receiptedBy: 'donor-advised-fund' }),
    ])
    expect(year.match(/Download 2026 letter/g)).toHaveLength(2)
    expect(year).toContain('from Example Organization')
    expect(year).toContain('from Example Foundation')
  })

  it('offers no letter or receipt before it knows which legal entity received each donation', () => {
    // The page would otherwise print one letter for the donation that names its
    // entity and another for the one that takes its location's, where the
    // server counts both toward the main location's entity.
    const [year = '', ...lines] = draw(
      [donation(1, { receiptingEntity: 5 }), donation(2, { location: 1 })],
      null,
    )
    expect(year.match(/Download 2026 letter/g)).toBeNull()
    expect(lines.join('')).not.toContain('Download receipt')
    expect(lines.at(-1)).toContain('Total: $20.00')
  })
})

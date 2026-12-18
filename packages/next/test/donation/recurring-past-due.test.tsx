import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { useRecurringDonations } from '@pravahaone/payload-donation/client/react'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { DonateClient } from '../../src/donation/donate-client'
import { RecurringDonationSection } from '../../src/donation/recurring-donation-section'

/**
 * A monthly donation whose card failed (`past_due`) still runs
 * (`isRecurringDonationRunning` says so). The donate page tells such a donor
 * they already give monthly, and the account page shows that plan, not a
 * newer cancelled one.
 */

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('frequency=monthly'),
}))
vi.mock('@tanstack/react-query', async (actual) => ({
  ...(await actual<typeof import('@tanstack/react-query')>()),
  useMutation: () => ({ error: null, isPending: false, mutate: () => {} }),
  useQueryClient: () => ({ invalidateQueries: () => undefined }),
}))
vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useDonationLocations: () => ({ data: [] }),
  useRecurringDonations: vi.fn(),
  useWaysToDonate: () => ({ data: undefined }),
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: { id: 7 } }),
}))
vi.mock('@pravahaone/next/payment', () => ({
  ReportedDonations: () => null,
  PaymentReportForm: () => null,
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

const plan = (status: string, amount: number) => ({
  amount,
  currency: 'usd',
  id: `plan-${status}`,
  interval: 'month',
  processor: 'stripe',
  status,
})

const wrap = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  )

describe('a monthly donation whose card failed', () => {
  it('is named on the donate page as a plan the donor already has', () => {
    vi.mocked(useRecurringDonations).mockReturnValue({
      data: [plan('active', 2500)],
    } as never)
    const control = wrap(
      <DonateClient
        accountPath="/account/donations"
        currency="usd"
        locale="en"
        presetAmounts={[25, 50]}
      />,
    )
    expect(control, 'an active plan is named (control)').toContain(
      'data-existing-recurring',
    )

    vi.mocked(useRecurringDonations).mockReturnValue({
      data: [plan('past_due', 2500)],
    } as never)
    const html = wrap(
      <DonateClient
        accountPath="/account/donations"
        currency="usd"
        locale="en"
        presetAmounts={[25, 50]}
      />,
    )
    expect
      .soft(html, 'donate page, monthly chosen, plan past_due')
      .toContain('data-existing-recurring')
  })

  it('is the plan the account page shows, not a newer cancelled one', () => {
    // Newest first, as the hook answers.
    vi.mocked(useRecurringDonations).mockReturnValue({
      data: [plan('canceled', 1000), plan('past_due', 2500)],
    } as never)
    const html = wrap(<RecurringDonationSection locale="en" />)
    expect.soft(html, 'account section status').toContain('Past due')
    expect.soft(html, 'account section status').not.toContain('Canceled')
  })
})

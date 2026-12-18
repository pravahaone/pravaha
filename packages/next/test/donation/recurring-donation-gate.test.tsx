import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { useRecurringDonations } from '@pravahaone/payload-donation/client/react'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'

import { RecurringDonationGate } from '../../src/donation/recurring-donation-gate'

vi.mock('@pravahaone/payload-donation/client/react', () => ({
  useRecurringDonations: vi.fn(),
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ user: { id: 7 } }),
}))

const en = (await getDonationMessages('en')) as AbstractIntlMessages

/** The page that closes the account, for a member whose read of recurring donations answered `data`. */
const draw = (data: undefined | { canceledAt?: string; status: string }[]) => {
  vi.mocked(useRecurringDonations).mockReturnValue({ data } as never)
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <RecurringDonationGate accountPath="/account/donations" locale="en">
        <form>closing</form>
      </RecurringDonationGate>
    </NextIntlClientProvider>,
  )
}

describe('the page that closes the account, on a site that takes donations', () => {
  it('gives the reason and the way to cancel in its place while a recurring donation runs', () => {
    for (const status of ['active', 'past_due', 'paused']) {
      const html = draw([{ status: 'canceled' }, { status }])
      expect(html).toContain('so your account cannot be closed yet')
      expect(html).toMatch(
        /<a[^>]*href="\/en\/account\/donations"[^>]*>Manage your recurring donation<\/a>/,
      )
      expect(html).not.toContain('<form>')
    }
  })

  it('is as it was with none running, and where the read failed or has not answered', () => {
    for (const data of [
      [],
      [{ status: 'canceled' }, { status: 'incomplete_expired' }],
      // Cancelled by the donor, running to the end of its period.
      [{ canceledAt: '2026-01-05T12:00:00.000Z', status: 'active' }],
      undefined,
    ]) {
      expect(draw(data)).toBe('<form>closing</form>')
    }
  })
})

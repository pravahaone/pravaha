import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { Pricing } from '@pravahaone/payload-reservation/lib'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

import { PriceChooser } from '../../src/reservation/price-chooser'

const en = (await getReservationMessages('en')) as AbstractIntlMessages

const draw = (props: Partial<Parameters<typeof PriceChooser>[0]>) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <PriceChooser
        chosen={null}
        currency="usd"
        guestCount={1}
        idPrefix="test"
        onChosen={() => {}}
        pricing={null}
        {...props}
      />
    </NextIntlClientProvider>,
  )

const fixed: Pricing = {
  amount: 1000,
  currency: 'usd',
  mode: 'fixed',
  settlement: 'now',
  unit: 'per-person',
}

describe('the price chooser', () => {
  it('offers a donation beside a price that invites one, and adds it to what is charged', () => {
    const invited = { ...fixed, invitesDonation: true }
    const html = draw({
      donation: 1500,
      guestCount: 3,
      onDonation: () => {},
      pricing: invited,
    })
    expect(html).toContain('Add a donation (optional)')
    expect(html).toContain('Total: $30.00.')
    expect(html).toContain('With your donation: $45.00.')
    // A form that takes no donation, or a price that does not invite one, or
    // one not paid now: no donation.
    expect(draw({ guestCount: 3, pricing: invited })).not.toContain('donation')
    expect(
      draw({ guestCount: 3, onDonation: () => {}, pricing: fixed }),
    ).not.toContain('Add a donation')
    expect(
      draw({
        guestCount: 3,
        onDonation: () => {},
        pricing: { ...invited, settlement: 'on-arrival' },
      }),
    ).not.toContain('Add a donation')
  })

  it('prices per session attended, and words a sliding scale with no top as a floor', () => {
    const html = draw({
      guestCount: 2,
      pricing: { ...fixed, unit: 'per-person-per-session' },
      sessions: 2,
    })
    expect(html).toContain('$10.00 per person per session')
    expect(html).toContain('Total: $40.00.')
    expect(
      draw({
        pricing: {
          currency: 'usd',
          minimum: 1000,
          mode: 'sliding',
          settlement: 'now',
          unit: 'per-person',
        },
      }),
    ).toContain('at least $10.00')
  })

  it('asks for the guest’s amount under a suggested one, without the word donation', () => {
    const html = draw({
      pricing: {
        amount: 1500,
        currency: 'usd',
        minimum: 500,
        mode: 'suggested',
        settlement: 'now',
        unit: 'per-person',
      },
    })
    expect(html).toContain(
      'Your amount per person, at least $5.00 (suggested $15.00)',
    )
    expect(html).not.toMatch(/donation|contribution/i)
  })

  it('heads a stay’s price "To help cover costs", and any other "Price"', () => {
    const stay = draw({ pricing: fixed, subject: 'stay' })
    expect(stay).toContain('To help cover costs')
    expect(stay).not.toMatch(/contribution/i)
    expect(draw({ pricing: fixed })).toContain('>Price<')
  })

  it("shows a price that names no currency in the plugin's", () => {
    const html = draw({
      currency: 'eur',
      pricing: { ...fixed, currency: null },
    })
    expect(html).toContain('€10.00')
  })
})

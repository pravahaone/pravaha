import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { Pricing } from '@pravahaone/payload-reservation/lib'
import { reservationMessages } from '@pravahaone/payload-reservation/messages'

import { PriceChooser } from '../../src/reservation/price-chooser'

const en = (await reservationMessages('en')) as AbstractIntlMessages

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
  it('offers a gift beside a price that invites one, and adds it to what is charged', () => {
    const invited = { ...fixed, invitesGift: true }
    const html = draw({
      gift: 1500,
      guestCount: 3,
      onGift: () => {},
      pricing: invited,
    })
    expect(html).toContain('Add a gift (optional)')
    expect(html).toContain('Total: $30.00.')
    expect(html).toContain('With your gift: $45.00.')
    // A form that takes no gift, or a price that does not invite one, or
    // one not paid now: no gift.
    expect(draw({ guestCount: 3, pricing: invited })).not.toContain('gift')
    expect(
      draw({ guestCount: 3, onGift: () => {}, pricing: fixed }),
    ).not.toContain('Add a gift')
    expect(
      draw({
        guestCount: 3,
        onGift: () => {},
        pricing: { ...invited, settlement: 'on-arrival' },
      }),
    ).not.toContain('Add a gift')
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

  it("shows a price that names no currency in the plugin's", () => {
    const html = draw({
      currency: 'eur',
      pricing: { ...fixed, currency: null },
    })
    expect(html).toContain('€10.00')
  })
})

import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import type { Event } from '@pravahaone/payload-reservation/types'

import { EventDetail } from '../../src/reservation/event-detail'

const en = await getReservationMessages('en')

vi.mock('next-intl/server', () => ({
  getNow: async () => new Date('2026-01-01T00:00:00Z'),
  getTimeZone: async () => 'UTC',
  getTranslations: async ({ namespace }: { namespace: string }) =>
    createTranslator({
      locale: 'en',
      messages: en as never,
      namespace,
    } as never),
}))

const renderEventDetail = async (pricing: Event['pricing']) =>
  renderToStaticMarkup(
    await EventDetail({
      currency: 'usd',
      event: {
        id: 1,
        pricing,
        sessions: [],
        slug: 'retreat',
        title: 'Retreat',
      } as unknown as Event,
      genders: [],
      locale: 'en',
      seatsLeft: new Map(),
    }),
  )

describe("an event's page", () => {
  it('words a suggested amount, and a price with none suggested, without the word donation', async () => {
    const suggested = {
      amount: 1500,
      currency: 'usd',
      mode: 'suggested',
      settlement: 'on-arrival',
      unit: 'per-person',
    } as Event['pricing']
    const html = await renderEventDetail(suggested)
    expect(html).toContain('Suggested: $15.00 per person')
    expect(html).not.toMatch(/donation/i)
    const none = await renderEventDetail({ ...suggested!, amount: null })
    expect(none).toContain('You choose the amount')
    expect(none).not.toMatch(/donation/i)
  })
})

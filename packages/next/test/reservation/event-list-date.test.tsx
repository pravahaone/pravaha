import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import type { Event } from '@pravahaone/payload-reservation/types'

import { EventList } from '../../src/reservation/event-list'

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

/**
 * The events list is sorted by an event's earliest start, so it prints that
 * start, not
 * the first session row's. Staff added a Friday evening session to a
 * Saturday event; it was appended as row 1.
 */
describe('an event whose earliest session is not its first row', () => {
  it('is listed with its earliest date', async () => {
    const saturday = '2027-06-05T10:00:00.000Z'
    const friday = '2027-06-04T18:00:00.000Z'
    const html = renderToStaticMarkup(
      await EventList({
        events: [
          {
            endTime: '2027-06-05T12:00:00.000Z',
            id: 1,
            sessions: [
              {
                capacity: 5,
                endTime: '2027-06-05T12:00:00.000Z',
                id: 'a',
                startTime: saturday,
              },
              {
                capacity: 5,
                endTime: '2027-06-04T20:00:00.000Z',
                id: 'b',
                startTime: friday,
              },
            ],
            slug: 'retreat',
            startTime: friday,
            title: 'Retreat',
          } as unknown as Event,
        ],
        locale: 'en',
      }),
    )
    // Precondition: the event is listed with a date.
    expect(html).toContain('Retreat')
    expect
      .soft(html, 'listed date (Friday Jun 4 is the earliest)')
      .toMatch(/Jun 4, 2027/)
    expect.soft(html, 'listed date').not.toMatch(/Jun 5, 2027/)
  })
})

import { createFormatter, createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import type { Event } from '@pravahaone/payload-reservation/types'

import { EventDetail } from '../../src/reservation/event-detail'
import { EventList } from '../../src/reservation/event-list'
import { formatSessionName } from '../../src/reservation/format-session-name'

const en = await getReservationMessages('en')

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ isLoading: false, user: null }),
}))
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

// As the plugin stores them at a location in Auckland: the days at noon in
// UTC, the times the moments they begin and end there.
const festival = {
  endTime: '2027-10-06T10:59:59.999Z',
  id: 1,
  location: { id: 1, name: 'Ground', timezone: 'Pacific/Auckland' },
  sessions: [
    {
      allDay: true,
      endTime: '2027-10-06T10:59:59.999Z',
      firstDay: '2027-10-04T12:00:00.000Z',
      id: 'a',
      lastDay: '2027-10-06T12:00:00.000Z',
      startTime: '2027-10-03T11:00:00.000Z',
    },
  ],
  registrationOpen: false,
  slug: 'festival',
  startTime: '2027-10-03T11:00:00.000Z',
  title: 'Festival',
} as unknown as Event

/** Returns markup as its text; a range is written with thin spaces. */
const getText = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replaceAll('\u2009', ' ')

describe('an all-day session', () => {
  it('is its days, with no hours, on the event’s page', async () => {
    const text = getText(
      renderToStaticMarkup(
        await EventDetail({
          currency: 'usd',
          event: festival,
          genders: [],
          locale: 'en',
          seatsLeft: new Map(),
        }),
      ),
    )
    expect
      .soft(text)
      .toContain('Monday, October 4 – Wednesday, October 6, 2027')
    expect.soft(text).not.toMatch(/\d:\d\d/)
  })

  it('is its days in the list of events', async () => {
    const text = getText(
      renderToStaticMarkup(
        await EventList({ events: [festival], locale: 'en' }),
      ),
    )
    expect.soft(text).toContain('Oct 4 – 6, 2027')
    expect.soft(text).not.toMatch(/\d:\d\d/)
  })

  it('is its days on a desk button', () => {
    const format = createFormatter({ locale: 'en', timeZone: 'UTC' })
    const session = festival.sessions[0] as never
    const name = (more: object) =>
      formatSessionName(
        { ...(session as object), ...more } as never,
        format,
        'Pacific/Auckland',
      ).replaceAll('\u2009', ' ')
    expect.soft(name({})).toBe('Oct 4 – 6, 2027')
    expect
      .soft(name({ label: 'Fair', lastDay: '2027-10-04T12:00:00.000Z' }))
      .toBe('Fair · Mon, Oct 4')
  })
})

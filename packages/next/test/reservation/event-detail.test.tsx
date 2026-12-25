import { createTranslator } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import type { Event } from '@pravahaone/payload-reservation/types'

import { EventDetail } from '../../src/reservation/event-detail'

const en = await getReservationMessages('en')
const closed = (en as { reservation: { event: { closed: string } } })
  .reservation.event.closed

/** A site's own words, merged over the module's as the app merges them. */
const site = vi.hoisted(() => ({ event: {} as Record<string, string> }))

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ isLoading: false, user: null }),
}))
vi.mock('next-intl/server', () => ({
  getNow: async () => new Date('2026-01-01T00:00:00Z'),
  getTimeZone: async () => 'UTC',
  getTranslations: async ({ namespace }: { namespace: string }) => {
    const { reservation } = en as { reservation: { event: object } }
    return createTranslator({
      locale: 'en',
      messages: {
        ...en,
        reservation: {
          ...reservation,
          event: { ...reservation.event, ...site.event },
        },
      } as never,
      namespace,
    } as never)
  },
}))

const renderEventDetail = async (
  pricing: Event['pricing'],
  more: Partial<Event> = {},
) =>
  renderToStaticMarkup(
    await EventDetail({
      currency: 'usd',
      event: {
        id: 1,
        pricing,
        sessions: [],
        slug: 'retreat',
        title: 'Retreat',
        ...more,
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

  // A session to come, with or without a seat count.
  const session = (capacity: null | number) => ({
    capacity,
    endTime: '2026-03-21T12:00:00Z',
    id: 's1',
    startTime: '2026-03-21T10:00:00Z',
  })

  it('says registration is closed only where the event counts seats', async () => {
    const closedPage = await renderEventDetail(
      null as never,
      {
        registrationOpen: false,
        sessions: [session(40)],
      } as Partial<Event>,
    )
    expect(closedPage).toContain(closed)
    const neverPage = await renderEventDetail(
      null as never,
      {
        registrationOpen: false,
        sessions: [session(null)],
      } as Partial<Event>,
    )
    expect(neverPage).not.toContain(closed)
  })

  it('says a site’s own line of an event that never takes registrations, and nothing where the site has none', async () => {
    const never = {
      registrationOpen: false,
      sessions: [session(null)],
    } as Partial<Event>
    const line = 'Come as you are.'
    expect(await renderEventDetail(null as never, never)).not.toContain(line)
    site.event = { noRegistration: line }
    try {
      expect(await renderEventDetail(null as never, never)).toContain(line)
      // Not of an event that counts seats, nor of one that is over.
      expect(
        await renderEventDetail(
          null as never,
          {
            registrationOpen: false,
            sessions: [session(40)],
          } as Partial<Event>,
        ),
      ).not.toContain(line)
      expect(
        await renderEventDetail(
          null as never,
          {
            registrationOpen: false,
            sessions: [
              {
                ...session(null),
                endTime: '2025-03-21T12:00:00Z',
                startTime: '2025-03-21T10:00:00Z',
              },
            ],
          } as Partial<Event>,
        ),
      ).not.toContain(line)
    } finally {
      site.event = {}
    }
  })

  it('offers a calendar file only while a session is still to come', async () => {
    const over = {
      ...session(null),
      endTime: '2025-03-21T12:00:00Z',
      id: 's0',
      startTime: '2025-03-21T10:00:00Z',
    }
    const ahead = {
      registrationOpen: false,
      sessions: [over, session(null)],
    } as Partial<Event>
    expect(await renderEventDetail(null as never, ahead)).toContain(
      'calendar.ics',
    )
    const past = {
      registrationOpen: false,
      sessions: [over],
    } as Partial<Event>
    expect(await renderEventDetail(null as never, past)).not.toContain(
      'calendar.ics',
    )
  })

  it('offers a bed with a registration only while registration is open', async () => {
    const html = await renderEventDetail(
      null as never,
      {
        lodging: { nights: 'fixed', offer: 'optional' },
        registrationOpen: false,
        sessions: [session(40)],
      } as Partial<Event>,
    )
    expect(html).not.toContain('can be requested with your registration')
  })

  it('says when registration opens, before its opening time', async () => {
    const html = await renderEventDetail(
      null as never,
      {
        location: { timezone: 'America/Chicago' },
        registrationOpensAt: '2026-02-01T09:00:00.000Z',
        sessions: [
          {
            capacity: 40,
            endTime: '2026-03-21T12:00:00Z',
            id: 's1',
            startTime: '2026-03-21T10:00:00Z',
          },
        ],
      } as Partial<Event>,
    )
    // Written long, on the clock of the event's place, with its zone named.
    expect(html).toContain(
      'Registration opens on February 1, 2026 at 3:00 AM CST.',
    )
    expect(html).not.toContain(closed)
  })
})

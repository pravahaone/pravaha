import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { prerender } from 'react-dom/static'
import { describe, expect, it, vi } from 'vitest'

import { getDayInZone } from '@pravahaone/core/lib'
import type { OpenEvent } from '@pravahaone/payload-reservation/api'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import { getLodgingNights } from '@pravahaone/payload-reservation/server'

import { RegistrationsSection } from '../../src/reservation/registrations-section'

const open = vi.hoisted(() => ({ events: [] as unknown[] }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('event=1'),
}))
vi.mock('@tanstack/react-query', () => ({
  useMutation: () => ({ isPending: false, mutate: vi.fn(), reset: vi.fn() }),
}))
vi.mock('@pravahaone/next/profile', () => ({
  AccountGate: ({ children }: { children: React.ReactNode }) => children,
  BothNamesDialog: () => null,
  useAccountUser: () => ({
    refresh: vi.fn(),
    user: { firstName: 'A', id: 7, lastName: 'Member' },
  }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  usePaymentInstructions: () => null,
}))
vi.mock('@pravahaone/payload-reservation/client/react', () => ({
  useGuestSuggestions: () => [],
  useLinkedRegistrations: () => [],
  useOpenEvents: () => open.events,
  useRegistrations: () => ({ refresh: vi.fn(), registrations: [] }),
  useStayPricing: () => null,
}))

const en = (await getReservationMessages('en')) as AbstractIntlMessages

const SITE_ZONE = 'America/Chicago'

/**
 * The member's form with `event` preselected, on a site in `SITE_ZONE`,
 * rendered on the server; a render that throws fails the test.
 */
const draw = async (event: OpenEvent): Promise<string> => {
  open.events = [event]
  const failures: unknown[] = []
  const { prelude } = await prerender(
    <NextIntlClientProvider locale="en" messages={en} timeZone={SITE_ZONE}>
      <RegistrationsSection
        ageOfMajority={18}
        currency="usd"
        genders={[]}
        locale="en"
      />
    </NextIntlClientProvider>,
    { onError: (error) => void failures.push(error) },
  )
  expect(failures).toEqual([])
  return new Response(prelude).text()
}

/** An attribute of the date input `id`. */
const bound = (html: string, id: string, attribute: 'max' | 'min' | 'value') =>
  new RegExp(`<input[^>]*id="${id}"[^>]*>`)
    .exec(html)?.[0]
    .match(new RegExp(`${attribute}="([^"]*)"`))?.[1]

/** An event whose one session runs 20:00 to 22:00 on 8 January in Chicago. */
const retreat = (location?: OpenEvent['location']) =>
  ({
    attendance: 'whole-event',
    id: 1,
    location,
    lodging: { nights: 'extendable', offer: 'required' },
    sessions: [
      {
        capacity: null,
        endTime: '2027-01-09T04:00:00.000Z',
        id: 's1',
        startTime: '2027-01-09T02:00:00.000Z',
      },
    ],
    title: 'Retreat',
  }) satisfies OpenEvent

describe("the member's registration form", () => {
  it.each([
    ['with no location, on the site’s clock', undefined, SITE_ZONE],
    [
      'at a location, on its clock',
      { id: 2, name: 'Main Hall', timezone: 'Asia/Kolkata' },
      'Asia/Kolkata',
    ],
  ])(
    'offers the nights the server books for an event %s',
    async (_, location, zone) => {
      const event = retreat(location)
      const html = await draw(event)
      const server = getLodgingNights(
        { lodging: { nights: 'extendable' } } as never,
        event.sessions,
        {},
        zone,
      )
      expect(bound(html, 'registration-check-in', 'value')).toBe(
        getDayInZone(server.checkIn, zone),
      )
      expect(bound(html, 'registration-check-out', 'value')).toBe(
        getDayInZone(server.checkOut, zone),
      )
    },
  )

  it('offers the night of an evening session’s own day', async () => {
    const html = await draw(retreat())
    expect(html).toContain('Jan 8, 2027')
    expect(bound(html, 'registration-check-in', 'value')).toBe('2027-01-08')
    expect(bound(html, 'registration-check-out', 'value')).toBe('2027-01-09')
  })

  it('offers no session that is over, except of an event attended as a whole', async () => {
    const event = {
      attendance: 'any-sessions',
      id: 1,
      sessions: [
        {
          capacity: null,
          endTime: '2020-01-09T04:00:00.000Z',
          id: 's1',
          label: 'Over',
          startTime: '2020-01-09T02:00:00.000Z',
        },
        {
          capacity: null,
          endTime: '2099-01-09T04:00:00.000Z',
          id: 's2',
          label: 'Ahead',
          startTime: '2099-01-09T02:00:00.000Z',
        },
      ],
      title: 'Talks',
    } satisfies OpenEvent
    const some = await draw(event)
    expect(some).toContain('Ahead: ')
    expect(some).not.toContain('Over: ')
    expect(await draw({ ...event, attendance: 'one-session' })).not.toContain(
      'Over: ',
    )
    expect(await draw({ ...event, attendance: 'whole-event' })).toContain(
      'Over: ',
    )
  })

  it('offers in each date field only the days the server takes', async () => {
    const html = await draw(retreat())
    // Arrival: from today to the day of the last session.
    expect(bound(html, 'registration-check-in', 'min')).toBe(
      getDayInZone(new Date().toISOString(), SITE_ZONE),
    )
    expect(bound(html, 'registration-check-in', 'max')).toBe('2027-01-08')
    // Departure: after the arrival, and no more than the longest stay on.
    expect(bound(html, 'registration-check-out', 'min')).toBe('2027-01-09')
    expect(bound(html, 'registration-check-out', 'max')).toBe('2027-02-07')
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ClosedRegistration,
  EventRegistration,
  type EventRegistrationProps,
} from '@pravahaone/next/reservation'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

/**
 * A site that draws its own event page imports the way to register from the
 * package's reservation entry, as a page outside the package does, and
 * renders it with the props it documents.
 */

const reader = vi.hoisted(() => ({
  registrations: {} as { isError?: boolean; registrations: unknown },
  user: null as null | { id: number },
}))

vi.mock('@pravahaone/payload-profile/client/react', () => ({
  useCurrentUser: () => ({ isLoading: false, user: reader.user }),
}))
vi.mock('@pravahaone/payload-reservation/client/react', () => ({
  useGuestSuggestions: () => [],
  useRegistrations: () => reader.registrations,
  useStayPricing: () => null,
}))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ country: 'US' }),
}))

const en = (await getReservationMessages('en')) as AbstractIntlMessages

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  reader.user = null
  act(() => root.unmount())
  container.remove()
})

const props: EventRegistrationProps = {
  accountHref: '/en/account/registrations?event=7',
  ageOfMajority: 18,
  currency: 'usd',
  eventId: 7,
  genders: [],
  lodging: { offer: 'none' },
  names: true,
  pricing: null,
  sessions: [
    {
      endTime: '2099-03-21T12:00:00.000Z',
      id: 's1',
      label: 'Day 1',
      startTime: '2099-03-21T10:00:00.000Z',
    },
    {
      endTime: '2099-03-22T12:00:00.000Z',
      id: 's2',
      label: 'Day 2',
      startTime: '2099-03-22T10:00:00.000Z',
    },
  ],
  timezone: 'UTC',
  waiver: null,
  wholeEvent: false,
}

const draw = (children: React.ReactNode) =>
  act(async () =>
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          {children}
        </NextIntlClientProvider>
      </QueryClientProvider>,
    ),
  )

describe('the way to register, drawn on a site’s own event page', () => {
  it('renders the visitor’s form with the sessions it is given', async () => {
    await draw(<EventRegistration {...props} />)
    expect(container.querySelector('form')).not.toBeNull()
    expect(container.textContent).toContain('Day 1')
    expect(container.textContent).toContain('Day 2')
  })

  /** What a member reads whose registrations, of event 7 or 8, are these. */
  const readAsMember = async (
    registrations: null | [event: number, status: string][],
    isError = false,
  ) => {
    reader.user = { id: 1 }
    reader.registrations = {
      isError,
      registrations:
        registrations?.map(([id, status]) => ({ event: { id }, status })) ??
        null,
    }
    await draw(<EventRegistration {...props} className="w-full" />)
    return container.textContent
  }

  it('gives a member without a registration that stands a button to their account page', async () => {
    for (const none of [[], [[7, 'cancelled']], [[8, 'confirmed']]] as [
      number,
      string,
    ][][]) {
      expect(await readAsMember(none)).toBe('Register')
    }
    const link = container.querySelector('a')!
    expect(link.getAttribute('href')).toBe(props.accountHref)
    expect(link.className).toContain('bg-primary')
    expect(link.className).toContain('w-full')
  })

  it('tells a registered member so, with the way to their ticket', async () => {
    expect(await readAsMember([[7, 'confirmed']])).toBe(
      'You are registeredSee your ticket',
    )
    // Not the page with the event chosen, whose form would register again.
    expect(container.querySelector('a')!.getAttribute('href')).toBe(
      '/en/account/registrations',
    )
    expect(
      await readAsMember([
        [7, 'waitlisted'],
        [7, 'cancelled'],
        [7, 'confirmed'],
      ]),
    ).toContain('You are registered')
    await draw(<EventRegistration {...props} registrationsHref="/en/mine" />)
    expect(container.querySelector('a')!.getAttribute('href')).toBe('/en/mine')
  })

  it.each([
    ['waitlisted', 'Waitlisted'],
    ['pending', 'Awaiting confirmation'],
    ['attended', 'Attended'],
  ])(
    'names a %s registration as the account page does',
    async (status, words) => {
      expect(await readAsMember([[7, status]])).toBe(`${words}See your ticket`)
    },
  )

  it('says nothing until the answer is there, and lets a member register where none comes', async () => {
    expect(await readAsMember(null)).toBe('')
    expect(await readAsMember(null, true)).toBe('Register')
  })

  it('tells a registered member so once registration is closed, and everyone else that it is', async () => {
    const closed = () => (
      <ClosedRegistration accountHref={props.accountHref} eventId={7}>
        Closed
      </ClosedRegistration>
    )
    await draw(closed())
    expect(container.textContent).toBe('Closed')
    reader.user = { id: 1 }
    for (const [registrations, words] of [
      [null, 'Closed'],
      [[], 'Closed'],
      [
        [{ event: { id: 7 }, status: 'confirmed' }],
        'You are registeredSee your ticket',
      ],
    ] as const) {
      reader.registrations = { registrations }
      await draw(closed())
      expect(container.textContent).toBe(words)
    }
  })
})

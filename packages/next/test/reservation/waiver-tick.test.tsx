// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { OpenEvent } from '@pravahaone/payload-reservation/api'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

import { NewReservationDialog } from '../../src/reservation/new-reservation-dialog'
import { RegistrationsSection } from '../../src/reservation/registrations-section'

const sent = vi.hoisted(() => ({ requests: [] as unknown[] }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('event=1'),
}))
vi.mock('@pravahaone/next/profile', () => ({
  AccountGate: ({ children }: { children: React.ReactNode }) => children,
  BothNamesDialog: () => null,
  useAccountUser: () => ({
    refresh: vi.fn(),
    user: { familyName: 'Member', givenName: 'A', id: 7 },
  }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  usePaymentInstructions: () => null,
}))
vi.mock('@pravahaone/payload-reservation/client/react', () => ({
  useGuestSuggestions: () => [],
  useLinkedRegistrations: () => [],
  useOpenEvents: () => EVENTS,
  useRegistrations: () => ({ refresh: vi.fn(), registrations: [] }),
  useStayPricing: () => null,
}))
vi.mock('@pravahaone/payload-reservation/api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@pravahaone/payload-reservation/api')
  >()),
  requestRegistration: async (request: unknown) => {
    sent.requests.push(request)
    return { ok: false, refused: null }
  },
}))

/** A one-session event with its own waiver, free, no lodging. */
const withWaiver = (id: number, title: string, waiver: number) =>
  ({
    askedWaiver: {
      id: waiver,
      slug: `waiver-${waiver}`,
      title: `${title} waiver`,
    },
    attendance: 'whole-event',
    id,
    sessions: [
      {
        capacity: null,
        endTime: '2099-03-01T12:00:00.000Z',
        id: `s${id}`,
        startTime: '2099-03-01T10:00:00.000Z',
      },
    ],
    title,
  }) satisfies OpenEvent

const EVENTS: OpenEvent[] = [
  withWaiver(1, 'Event A', 11),
  withWaiver(2, 'Event B', 22),
]

const en = (await getReservationMessages('en')) as AbstractIntlMessages

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  sent.requests = []
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const waiverBox = () =>
  container.querySelector<HTMLElement>('[role="checkbox"]')

/** Picks `value` in the native select `id`, as the browser does. */
const pick = async (root: ParentNode, id: string, value: string) => {
  const select = root.querySelector<HTMLSelectElement>(`#${id}`)!
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )!.set!.call(select, value)
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/** A house whose one stay type asks its own waiver. */
const house = (id: number, name: string) => ({
  id,
  name,
  stayTypes: [
    {
      asksWaiver: true,
      id: `t${id}`,
      name: 'Guest stay',
      pricing: { mode: 'free' as const },
      waiverSlug: `house-waiver-${id}`,
    },
  ],
  timezone: 'UTC',
})

describe('a waiver tick, after the member switches event or house', () => {
  it("does not carry event A's waiver tick over to event B", async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider
            locale="en"
            messages={en}
            timeZone="America/Chicago"
          >
            <RegistrationsSection
              ageOfMajority={18}
              currency="usd"
              genders={[]}
              locale="en"
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    // Event A is open; the member ticks its waiver.
    expect(container.textContent).toContain('Event A waiver')
    await act(async () => waiverBox()?.click())
    expect(waiverBox()?.getAttribute('aria-checked')).toBe('true')

    // The member picks event B instead.
    const select = container.querySelector<HTMLSelectElement>(
      '#registration-event',
    )!
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value',
      )!.set!.call(select, '2')
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(container.textContent).toContain('Event B waiver')

    // B's waiver was never ticked: it shows unticked, and a submit is
    // refused until it is.
    expect(waiverBox()?.getAttribute('aria-checked')).toBe('false')
    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })
    await vi.waitFor(() =>
      expect(container.textContent).toContain(
        'Please accept the waiver to register.',
      ),
    )
    expect(sent.requests).toEqual([])
  })

  it("does not carry house A's waiver tick over to house B in the new stay dialog", async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <NewReservationDialog
              ageOfMajority={18}
              currency="usd"
              disabled={false}
              genders={[]}
              locale="en"
              locations={[house(1, 'House A'), house(2, 'House B')]}
              onCreated={() => undefined}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    await act(async () => container.querySelector('button')?.click())
    const box = () =>
      document.querySelector<HTMLElement>('form [role="checkbox"]')
    await pick(document, 'reservation-location', '1')
    expect(
      document.querySelector('a[href="/en/legal/house-waiver-1"]'),
    ).not.toBeNull()
    await act(async () => box()?.click())
    expect(box()?.getAttribute('aria-checked')).toBe('true')

    // The member picks house B instead: its waiver was never ticked.
    await pick(document, 'reservation-location', '2')
    expect(
      document.querySelector('a[href="/en/legal/house-waiver-2"]'),
    ).not.toBeNull()
    expect(box()?.getAttribute('aria-checked')).toBe('false')
  })
})

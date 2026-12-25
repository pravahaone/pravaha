// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

import { EditRegistrationPartyDialog } from '../../src/reservation/edit-registration-party-dialog'

const sent = vi.hoisted(() => ({ changes: [] as unknown[] }))

vi.mock('@pravahaone/payload-reservation/api', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@pravahaone/payload-reservation/api')
  >()),
  changeRegistration: async (_id: unknown, change: unknown) => {
    sent.changes.push(change)
    return { ok: true, result: {} }
  },
}))
vi.mock('@pravahaone/payload-reservation/client/react', () => ({
  useGuestSuggestions: () => [],
}))
vi.mock('@pravahaone/next/content', () => ({
  useSiteFormatter: () => ({ dateTime: (date: Date) => date.toISOString() }),
}))

const en = (await getReservationMessages('en')) as AbstractIntlMessages

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  sent.changes = []
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe("the account's change dialog for a registration's guests", () => {
  it('keeps each guest’s bed when the member saves with no change', async () => {
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              event={{
                attendance: 'whole-event',
                lodging: { nights: 'fixed', offer: 'optional' },
                sessions: [
                  {
                    endTime: '2099-01-01T12:00:00.000Z',
                    id: 's1',
                    startTime: '2099-01-01T10:00:00.000Z',
                  },
                ],
              }}
              genders={[{ label: 'Female', value: 'female' }]}
              onSaved={() => undefined}
              registration={{
                id: 1,
                party: [
                  {
                    ageGroup: 'adult',
                    gender: 'female',
                    id: 'p1',
                    name: 'Asha Guest',
                    needsBed: true,
                  },
                ],
              }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    const trigger = container.querySelector('button')
    await act(async () => trigger?.click())
    const form = document.querySelector('form')
    expect(form).not.toBeNull()
    await act(async () => {
      form?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })
    await vi.waitFor(() => expect(sent.changes).toHaveLength(1))
    const change = sent.changes[0] as { party: { needsBed?: boolean }[] }
    expect(change.party).toHaveLength(1)
    // The server reads a missing `needsBed` as no bed.
    expect(change.party[0]?.needsBed).toBe(true)
  })

  it('keeps each guest’s bed and gender when the event is not known', async () => {
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              event={null}
              genders={[{ label: 'Female', value: 'female' }]}
              onSaved={() => undefined}
              registration={{
                id: 1,
                party: [
                  {
                    ageGroup: 'adult',
                    gender: 'female',
                    id: 'p1',
                    name: 'Asha Guest',
                    needsBed: true,
                  },
                ],
              }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    const trigger = container.querySelector('button')
    await act(async () => trigger?.click())
    const form = document.querySelector('form')
    expect(form).not.toBeNull()
    await act(async () => {
      form?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })
    await vi.waitFor(() => expect(sent.changes).toHaveLength(1))
    const change = sent.changes[0] as {
      party: { gender?: string; needsBed?: boolean }[]
    }
    expect(change.party).toHaveLength(1)
    expect(change.party[0]?.needsBed).toBe(true)
    expect(change.party[0]?.gender).toBe('female')
  })

  it('lets a guest of an event attended in one session move to the other, never both', async () => {
    const session = (id: string, day: string) => ({
      endTime: `2099-01-0${day}T12:00:00.000Z`,
      id,
      startTime: `2099-01-0${day}T10:00:00.000Z`,
    })
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              event={{
                attendance: 'one-session',
                lodging: { nights: 'fixed', offer: 'none' },
                sessions: [session('s1', '1'), session('s2', '2')],
              }}
              genders={[]}
              onSaved={() => undefined}
              registration={{ id: 1, party: [], sessions: [{ session: 's1' }] }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    const trigger = container.querySelector('button')
    await act(async () => trigger?.click())
    const radios = [...document.querySelectorAll('[role="radio"]')]
    expect(radios).toHaveLength(2)
    expect(document.querySelectorAll('input[type="checkbox"]')).toHaveLength(0)
    expect(document.body.textContent).not.toContain('holds more than one')
    await act(async () => (radios[1] as HTMLElement).click())
    const form = document.querySelector('form')
    await act(async () => {
      form?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      )
    })
    await vi.waitFor(() => expect(sent.changes).toHaveLength(1))
    expect((sent.changes[0] as { sessionIds: string[] }).sessionIds).toEqual([
      's2',
    ])
  })

  it('adds no one more once registration has closed, but lets one take the place of another', async () => {
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              closed
              event={null}
              genders={[]}
              onSaved={() => undefined}
              registration={{
                id: 1,
                party: [
                  {
                    ageGroup: 'adult',
                    gender: '',
                    id: 'p1',
                    name: 'Asha Guest',
                  },
                ],
              }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    await act(async () => container.querySelector('button')?.click())
    const getButton = (words: RegExp) =>
      [...document.querySelectorAll('button')].find((button) =>
        words.test(button.textContent ?? ''),
      )
    expect(getButton(/Add accompanying guest/)).toBeUndefined()
    await act(async () => getButton(/^Remove/)?.click())
    expect(getButton(/Add accompanying guest/)).toBeDefined()
  })

  it('offers a session that is over only where the registration holds it', async () => {
    const session = (id: string, year: number) => ({
      endTime: `${year}-01-01T12:00:00.000Z`,
      id,
      label: id,
      startTime: `${year}-01-01T10:00:00.000Z`,
    })
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              event={{
                attendance: 'any-sessions',
                lodging: { nights: 'fixed', offer: 'none' },
                sessions: [
                  session('Over', 2020),
                  session('Held', 2021),
                  session('Ahead', 2099),
                ],
              }}
              genders={[]}
              onSaved={() => undefined}
              registration={{
                id: 1,
                party: [],
                sessions: [{ session: 'Held' }],
              }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    await act(async () => container.querySelector('button')?.click())
    expect(
      [...document.querySelectorAll('fieldset label')].map(
        (label) => label.textContent?.split(':')[0],
      ),
    ).toEqual(['Held', 'Ahead'])
  })

  it('shows no session as chosen where the registration holds two, and sends them only once one is picked', async () => {
    const session = (id: string, day: string) => ({
      endTime: `2099-01-0${day}T12:00:00.000Z`,
      id,
      startTime: `2099-01-0${day}T10:00:00.000Z`,
    })
    act(() =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <EditRegistrationPartyDialog
              ageOfMajority={18}
              event={{
                attendance: 'one-session',
                lodging: { nights: 'fixed', offer: 'none' },
                sessions: [session('s1', '1'), session('s2', '2')],
              }}
              genders={[]}
              onSaved={() => undefined}
              registration={{
                id: 1,
                party: [],
                sessions: [{ session: 's1' }, { session: 's2' }],
              }}
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    const submit = async () => {
      await act(async () => {
        document
          .querySelector('form')
          ?.dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
          )
      })
    }
    await act(async () => container.querySelector('button')?.click())
    const radios = [...document.querySelectorAll('[role="radio"]')]
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
    ])
    // The dialog says why none is chosen, and what picking one does.
    expect(document.body.textContent).toContain(
      'You are registered for more than one session. If you choose one, you give up the others.',
    )

    // Saved as it is, the change is of the party alone.
    await submit()
    await vi.waitFor(() => expect(sent.changes).toHaveLength(1))
    expect(sent.changes[0]).not.toHaveProperty('sessionIds')

    await act(async () => container.querySelector('button')?.click())
    const again = [...document.querySelectorAll('[role="radio"]')]
    await act(async () => (again[0] as HTMLElement).click())
    expect(again[0]?.getAttribute('aria-checked')).toBe('true')
    await submit()
    await vi.waitFor(() => expect(sent.changes).toHaveLength(2))
    expect((sent.changes[1] as { sessionIds: string[] }).sessionIds).toEqual([
      's1',
    ])
  })
})

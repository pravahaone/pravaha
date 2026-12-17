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
})

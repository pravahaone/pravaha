import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { prerender } from 'react-dom/static'
import { describe, expect, it, vi } from 'vitest'

import { getReservationMessages } from '@pravahaone/payload-reservation/messages'

import { ReservationsSection } from '../../src/reservation/reservations-section'

const phoneDialog = vi.hoisted(() => ({ props: [] as unknown[] }))

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@tanstack/react-query', () => ({
  useMutation: () => ({ isPending: false, mutate: vi.fn(), reset: vi.fn() }),
}))
vi.mock('@pravahaone/next/profile', () => ({
  AccountGate: ({ children }: { children: React.ReactNode }) => children,
  AddressDialog: () => null,
  BothNamesDialog: () => null,
  formatOneLinePostalAddress: () => '',
  PhoneDialog: (props: unknown) => {
    phoneDialog.props.push(props)
    return null
  },
  useAccountUser: () => ({
    refresh: vi.fn(),
    user: { firstName: 'A', id: 7, lastName: 'Member', phones: [] },
  }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  usePaymentInstructions: () => null,
}))
vi.mock('@pravahaone/payload-reservation/client/react', () => ({
  useLinkedStays: () => [],
  useStayLocations: () => [],
  useStays: () => ({ refresh: vi.fn(), stays: [] }),
}))

const en = (await getReservationMessages('en')) as AbstractIntlMessages

const WORDS = { locale: 'en', words: 'I agree to receive text messages.' }

/** The member's stays tab, for a member with no phone number on file. */
const draw = async (
  smsConsent?: typeof WORDS,
): Promise<Record<string, unknown>> => {
  phoneDialog.props = []
  const failures: unknown[] = []
  await prerender(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <ReservationsSection
        ageOfMajority={18}
        currency="usd"
        defaultCountry="US"
        genders={[]}
        locale="en"
        smsConsent={smsConsent}
      />
    </NextIntlClientProvider>,
    { onError: (error) => void failures.push(error) },
  )
  expect(failures).toEqual([])
  expect(phoneDialog.props).toHaveLength(1)
  return phoneDialog.props[0] as Record<string, unknown>
}

describe("the phone dialog of the member's stays tab", () => {
  it("gets the words of the site's consent box", async () => {
    expect((await draw(WORDS)).consent).toEqual(WORDS)
  })

  it('gets none where the site asks for no consent', async () => {
    expect((await draw()).consent).toBeUndefined()
  })
})

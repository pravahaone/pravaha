// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import {
  PhoneDialog,
  type SmsConsentWords,
} from '../../src/profile/account/phone-dialog'

const saveAccount = vi.hoisted(() =>
  vi.fn(async (_id: unknown, changes: { phones: unknown[] }) => ({
    ok: true,
    result: { doc: { phones: changes.phones } },
  })),
)

vi.mock('@pravahaone/payload-profile/api', () => ({ saveAccount }))

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

const CONSENT: SmsConsentWords = {
  locale: 'en',
  words: 'I agree to receive text messages from Example Organization.',
}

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
  act(() => root.unmount())
  container.remove()
  vi.clearAllMocks()
})

type Props = Partial<Parameters<typeof PhoneDialog>[0]>

const render = async (props: Props = {}) => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <QueryClientProvider client={new QueryClient()}>
          <PhoneDialog
            existingRows={[]}
            onSaved={() => undefined}
            userId={7}
            {...props}
          />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    )
  })
}

/** Opens the dialog that adds a number. */
const openAdd = async (props: Props = {}) => {
  await render(props)
  const trigger = [...document.querySelectorAll('button')].find(
    (button) => button.textContent === 'Add a phone number',
  )
  await act(async () => trigger!.click())
  await vi.waitFor(() =>
    expect(document.querySelector('[role="dialog"]')).not.toBeNull(),
  )
}

const box = () =>
  document.querySelector<HTMLElement>('[role="dialog"] [role="checkbox"]')

/** Types a number into the dialog. */
const type = async (number: string) => {
  const input = document.querySelector<HTMLInputElement>(
    '[role="dialog"] input[placeholder]',
  )!
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, number)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Types a number, if one is given, and submits the dialog's form. */
const submit = async (number?: string) => {
  if (number !== undefined) await type(number)
  await act(async () => {
    document
      .querySelector<HTMLFormElement>('[role="dialog"] form')!
      .requestSubmit()
  })
  await vi.waitFor(() => expect(saveAccount).toHaveBeenCalled())
}

describe("the consent box of the dialog that adds or edits a member's phone number", () => {
  it('is not shown, and nothing of it is sent, where the site asks for none', async () => {
    await openAdd()
    expect(box()).toBeNull()
    await submit('+1 312 555 0134')
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [{ number: '+1 312 555 0134' }],
    })
  })

  it("shows the site's words beside an unticked box, and sends that it was left so", async () => {
    await openAdd({ consent: CONSENT })
    expect(box()?.getAttribute('aria-checked')).toBe('false')
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain(
      CONSENT.words,
    )
    await submit('+1 312 555 0134')
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [
        {
          number: '+1 312 555 0134',
          smsConsent: { agreed: false, locale: 'en' },
        },
      ],
    })
  })

  it('sends the tick with the locale of the words shown, and no date or words', async () => {
    await openAdd({ consent: CONSENT })
    await act(async () => box()!.click())
    expect(box()?.getAttribute('aria-checked')).toBe('true')
    await submit('+1 312 555 0134')
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [
        {
          number: '+1 312 555 0134',
          smsConsent: { agreed: true, locale: 'en' },
        },
      ],
    })
  })

  const HELD = {
    agreed: true,
    agreedAt: '2026-11-01T09:30:00.000Z',
    locale: 'en',
    words: 'The words shown in November.',
  }
  const editFirst = () =>
    render({
      consent: CONSENT,
      editing: { index: 0, onOpenChange: () => undefined },
      existingRows: [
        { id: 'r1', number: '+13125550134', smsConsent: HELD },
        { id: 'r2', number: '+13125550135', smsConsent: HELD },
      ],
    })

  it('is ticked for a number edited that holds a consent, and sent for that row alone', async () => {
    await editFirst()
    await vi.waitFor(() =>
      expect(box()?.getAttribute('aria-checked')).toBe('true'),
    )
    await submit()
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [
        {
          id: 'r1',
          number: '+13125550134',
          smsConsent: { agreed: true, locale: 'en' },
        },
        { id: 'r2', number: '+13125550135' },
      ],
    })
  })

  it('is unticked again when another number is typed into the row', async () => {
    await editFirst()
    await vi.waitFor(() =>
      expect(box()?.getAttribute('aria-checked')).toBe('true'),
    )
    await submit('+1 312 555 0199')
    expect(box()?.getAttribute('aria-checked')).toBe('false')
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [
        {
          id: 'r1',
          number: '+1 312 555 0199',
          smsConsent: { agreed: false, locale: 'en' },
        },
        { id: 'r2', number: '+13125550135' },
      ],
    })
  })

  it('sends the row as a new one when the box is ticked again for another number', async () => {
    await editFirst()
    await type('+1 312 555 0199')
    await act(async () => box()!.click())
    await submit()
    // The server takes no tick for a changed number from a row it knows.
    const sent = saveAccount.mock.calls[0]![1].phones
    expect(JSON.parse(JSON.stringify(sent))).toEqual([
      {
        number: '+1 312 555 0199',
        smsConsent: { agreed: true, locale: 'en' },
      },
      { id: 'r2', number: '+13125550135' },
    ])
  })

  it('is left off every row that an added number is sent with', async () => {
    await openAdd({
      existingRows: [{ id: 'r1', number: '+13125550134', smsConsent: HELD }],
    })
    await submit('+1 312 555 0199')
    expect(saveAccount).toHaveBeenCalledWith(7, {
      phones: [
        { id: 'r1', number: '+13125550134' },
        { number: '+1 312 555 0199' },
      ],
    })
  })
})

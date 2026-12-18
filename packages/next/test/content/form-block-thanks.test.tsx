// @vitest-environment happy-dom
import { act } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { FormBlock } from '../../src/content/blocks/form/form-block'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@pravahaone/core/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@pravahaone/core/react')>()),
  Turnstile: () => null,
  turnstileEnabled: false,
  useCurrentUser: () => ({ user: null }),
}))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => ({ slugMap: { formSubmissions: 'form-submissions' } }),
}))
const submitForm = vi.hoisted(() => vi.fn(async () => ({ ok: true })))
vi.mock('@pravahaone/payload-content/api', () => ({ submitForm }))

const en = (await getContentMessages('en')) as AbstractIntlMessages

const THANKS = 'Thank you, we will write back soon.'

const confirmationMessage = {
  root: {
    children: [
      {
        children: [{ format: 0, text: THANKS, type: 'text', version: 1 }],
        direction: null,
        format: '',
        indent: 0,
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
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
})

const open = async () => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <FormBlock
          enableIntro={false}
          form={
            {
              confirmationMessage,
              confirmationType: 'message',
              fields: [{ blockType: 'text', label: 'Name', name: 'name' }],
              id: 'contact',
              submitButtonLabel: 'Send',
            } as never
          }
        />
      </NextIntlClientProvider>,
    )
  })
}

/**
 * Presses Send from the keyboard: the button has focus, and the form is sent.
 */
const sendFromButton = async () => {
  const button = container.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  )!
  button.focus()
  expect(document.activeElement).toBe(button)
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('a form block that was sent', () => {
  it('announces its thank-you in a status region, or moves focus to it', async () => {
    await open()
    await sendFromButton()

    expect(submitForm).toHaveBeenCalledTimes(1)
    const thanks = [...container.querySelectorAll('p')].find(
      (p) => p.textContent === THANKS,
    )
    expect(thanks, 'the thank-you is shown').toBeDefined()

    const announced = Boolean(
      thanks!.closest('[role="status"], [role="alert"], [aria-live]'),
    )
    const focused =
      document.activeElement !== null &&
      document.activeElement !== document.body &&
      document.activeElement.isConnected &&
      document.activeElement.contains(thanks!)
    expect(
      { announced, focused },
      'the thank-you is announced or holds focus',
    ).not.toEqual({ announced: false, focused: false })
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

/**
 * The signup form does not show "Please check your email" after a 429 or a
 * 5xx, for a mail that was never queued.
 */

const subscribe = vi.hoisted(() =>
  vi.fn(async (_input: object) => ({ ok: true, status: 200 })),
)
vi.mock('@pravahaone/payload-subscription/api', () => ({ subscribe }))

const { NewsletterSignupForm } =
  await import('../../src/subscription/signup-form')

const messages = (await getSubscriptionMessages('en')) as AbstractIntlMessages
const done = (messages as { subscription: { signup: { done: string } } })
  .subscription.signup.done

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

/** Fills the address, sends the form, and returns the page text. */
const send = async (status: number) => {
  subscribe.mockImplementation(async () => ({ ok: status < 300, status }))
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
          <NewsletterSignupForm
            locale="en"
            tags={[{ name: 'News', slug: 'news' }]}
          />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    )
  })
  const input = container.querySelector<HTMLInputElement>(
    'input[type="email"]',
  )!
  await act(async () => {
    // The prototype's setter, so React sees the change as typed.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, 'someone@example.com')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(subscribe, 'the form called subscribe').toHaveBeenCalled()
  return container.textContent ?? ''
}

describe('the signup form and an answer that is not a success', () => {
  it('control: a 200 shows the check-your-email text', async () => {
    expect(await send(200)).toContain(done)
  })

  it.each([429, 502, 503, 500])(
    'does not say "check your email" after a %i',
    async (status) => {
      expect
        .soft(await send(status), `page text after a ${status}`)
        .not.toContain(done)
    },
  )
})

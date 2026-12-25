// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { VerifyPhoneDialog } from '../../src/profile/account/verify-phone-dialog'

const requestPhoneVerification = vi.hoisted(() => vi.fn())

vi.mock('@pravahaone/payload-profile/api', () => ({
  requestPhoneVerification,
  verifyPhone: vi.fn(),
}))

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

// The server answers a request for a code the same whether a text left or
// not, so no line of the dialog may say as a fact that one did.
const CLAIMS_A_TEXT = /we texted|we sent|was texted|was sent/i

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

/** Opens the dialog for a number and returns what it says. */
const open = async (): Promise<string> => {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
        <QueryClientProvider client={new QueryClient()}>
          <VerifyPhoneDialog
            number="+12025550123"
            onOpenChange={() => undefined}
            onVerified={() => undefined}
          />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    )
  })
  await vi.waitFor(() =>
    expect(document.querySelector('[role="dialog"]')).not.toBeNull(),
  )
  return document.querySelector('[role="dialog"]')!.textContent ?? ''
}

describe('the dialog that verifies a phone number', () => {
  it('claims no text while the request for a code is not answered', async () => {
    requestPhoneVerification.mockReturnValue(new Promise(() => undefined))
    const said = await open()
    expect(said).toContain('Enter the 6-digit code for')
    expect(said).not.toMatch(CLAIMS_A_TEXT)
    expect(said).not.toContain('on its way')
  })

  it('claims no text when the server refused to send one', async () => {
    for (const refused of [
      // No SMS provider, a text the provider refused, the day's codes spent.
      { errors: [{ message: 'Text messages are not set up on this site.' }] },
      { errors: [{ message: 'Could not send a code right now.' }] },
      null,
    ]) {
      requestPhoneVerification.mockResolvedValue({ ok: false, refused })
      const said = await open()
      await vi.waitFor(() =>
        expect(document.querySelector('[role="alert"]')).not.toBeNull(),
      )
      expect(said).not.toMatch(CLAIMS_A_TEXT)
      expect(
        document.querySelector('[role="dialog"]')!.textContent,
      ).not.toContain('on its way')
      act(() => root.unmount())
      root = createRoot(container)
    }
  })

  it('says of a second request only that a code was asked for a moment ago', async () => {
    requestPhoneVerification.mockResolvedValue({
      ok: false,
      refused: { errors: [{ data: { retryAfterMs: 30_000 } }] },
    })
    await open()
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')!.textContent).toContain(
        'You asked for a code a moment ago. If it has arrived, enter it below.',
      ),
    )
    expect(document.querySelector('[role="dialog"]')!.textContent).not.toMatch(
      CLAIMS_A_TEXT,
    )
  })

  it('says after the answer only that a code is on its way if the number takes one', async () => {
    requestPhoneVerification.mockResolvedValue({ ok: true, result: {} })
    await open()
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')!.textContent).toContain(
        'a code is on its way',
      ),
    )
    const said = document.querySelector('[role="dialog"]')!.textContent ?? ''
    expect(said).toMatch(/^.*If we can verify .+ for you/)
    expect(said).not.toMatch(CLAIMS_A_TEXT)
  })
})

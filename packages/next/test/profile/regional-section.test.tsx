// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getProfileMessages } from '@pravahaone/payload-profile/messages'

import { RegionalSection } from '../../src/profile/account/regional-section'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
const saveAccount = vi.hoisted(() => vi.fn(async () => ({ ok: true })))

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/account/preferences',
  useRouter: () => router,
}))
vi.mock('@pravahaone/payload-profile/api', () => ({ saveAccount }))

const messages = (await getProfileMessages('en')) as AbstractIntlMessages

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

describe('the account’s language', () => {
  // It is the language of the account's mail; the address decides the page's.
  it('is saved without moving the page', async () => {
    const onChanged = vi.fn()
    await act(async () => {
      root.render(
        <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
          <QueryClientProvider client={new QueryClient()}>
            <RegionalSection
              locales={[
                { code: 'en', label: 'English' },
                { code: 'es', label: 'Español' },
              ]}
              onChanged={onChanged}
              user={{ id: 1, preferredLocale: 'en' } as never}
            />
          </QueryClientProvider>
        </NextIntlClientProvider>,
      )
    })
    const trigger = document.querySelector<HTMLElement>(
      '[id$="-preferred-locale"]',
    )
    expect(trigger).not.toBeNull()
    await act(async () => {
      trigger!.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0 }),
      )
      trigger!.click()
    })
    const option = [...document.querySelectorAll('[role="option"]')].find(
      (item) => item.textContent?.includes('Español'),
    )
    expect(option).toBeDefined()
    await act(async () => {
      ;(option as HTMLElement).click()
    })
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(saveAccount).toHaveBeenCalledWith(1, {
      preferredLocale: 'es',
      timezone: null,
    })
    expect(router.push).not.toHaveBeenCalled()
    expect(router.replace).not.toHaveBeenCalled()
  })
})

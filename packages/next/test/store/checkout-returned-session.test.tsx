// @vitest-environment happy-dom
import { act } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getStoreMessages } from '@pravahaone/payload-store/messages'

import { Checkout } from '../../src/store/checkout'

const calls = vi.hoisted(() => ({ confirmOrder: [] as unknown[] }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@pravahaone/payload-profile/client/react', () => ({
  // A guest: nobody is signed in.
  useCurrentUser: () => ({ isLoading: false, user: null }),
}))
// A browser that does not hold the cart: the provider has loaded, and there
// is no cart (`cartId` comes only from localStorage).
vi.mock('@payloadcms/plugin-ecommerce/client/react', () => ({
  useCart: () => ({
    cart: undefined,
    decrementItem: vi.fn(),
    incrementItem: vi.fn(),
    isLoading: false,
    removeItem: vi.fn(),
  }),
  useCurrency: () => ({
    currency: { code: 'USD', decimals: 2 },
    formatCurrency: (amount: number) => `$${(amount / 100).toFixed(2)}`,
  }),
  useEcommerce: () => ({ clearSession: vi.fn() }),
  usePayments: () => ({
    confirmOrder: async (...args: unknown[]) => {
      calls.confirmOrder.push(args)
      return { orderID: 1, orderKey: 'k' }
    },
    initiatePayment: vi.fn(),
  }),
}))
vi.mock('@pravahaone/payload-store/client/react', () => ({
  useCartQuote: () => ({
    data: undefined,
    isError: false,
    isPending: false,
    isPlaceholderData: false,
  }),
}))
vi.mock('@pravahaone/next/content', () => ({
  Media: () => null,
  useFormattingLocale: () => 'en',
}))
vi.mock('@pravahaone/next/profile', () => ({ TermsCheckbox: () => null }))
vi.mock('../../src/store/checkout-fulfillment-step', () => ({
  CheckoutFulfillmentStep: () => null,
}))
vi.mock('../../src/store/checkout-guest-details', () => ({
  CheckoutGuestDetails: () => null,
}))
vi.mock('../../src/store/checkout-summary', () => ({
  CheckoutSummary: () => null,
}))

const en = (await getStoreMessages('en')) as AbstractIntlMessages

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
  calls.confirmOrder = []
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('a guest back from Stripe in a browser that holds no cart', () => {
  it('is told the order is recorded later, not kept waiting', async () => {
    await act(async () =>
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
            <Checkout
              defaultCountry="US"
              locale="en"
              pickupLocations={[]}
              returnedSession="cs_test_returned"
              stripeConfigured
            />
          </NextIntlClientProvider>
        </QueryClientProvider>,
      ),
    )
    // Time for any effect, request or timer the page starts on its own.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 1000)))
    const text = container.textContent ?? ''
    expect(text).toContain('Your cart is empty.')
    expect(text).not.toContain('Recording your order…')
    expect(text).toContain('the order could not be recorded here')
    expect(calls.confirmOrder).toEqual([])
  })
})

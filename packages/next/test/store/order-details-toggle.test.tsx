import { act } from 'react'
// @vitest-environment happy-dom
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getStoreMessages } from '@pravahaone/payload-store/messages'

import { GuestOrderSection } from '../../src/store/orders-section'

/**
 * The order's details button names, by `aria-controls`, the element it
 * opens. That element exists whether the details are open or closed.
 */

const order = vi.hoisted(() => ({
  amount: 2400,
  createdAt: '2026-12-01T12:00:00.000Z',
  currency: 'USD',
  fulfillmentMethod: 'pickup',
  id: '01900000-0000-7000-8000-000000000129',
  items: [{ product: { title: 'A mug' }, quantity: 1 }],
  lines: { discounts: [], subtotal: 2400, total: 2400 },
  payment: { status: 'paid' },
  status: 'processing',
}))

vi.mock('@tanstack/react-query', () => ({
  useMutation: () => ({
    isError: false,
    isPending: false,
    isSuccess: false,
    mutate: vi.fn(),
    reset: vi.fn(),
  }),
}))
vi.mock('@pravahaone/core/react', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useReaderZone: (zone: string) => zone,
}))
vi.mock('@pravahaone/next/payment', () => ({
  PaymentReportForm: () => null,
  PaymentWays: () => null,
  ReportedPayment: () => null,
}))
vi.mock('@pravahaone/next/profile', () => ({
  AccountGate: ({ children }: { children: unknown }) => children,
  useAccountUser: () => ({ user: { id: 1 } }),
}))
vi.mock('@pravahaone/payload-payment/client/react', () => ({
  usePaymentInstructions: () => [],
}))
vi.mock('@pravahaone/payload-store/client/react', () => ({
  useGuestOrder: () => ({ failed: false, orders: [order], refresh: vi.fn() }),
  useOrders: () => ({ failed: false, orders: [order], refresh: vi.fn() }),
}))

const en = (await getStoreMessages('en')) as AbstractIntlMessages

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

describe('the order details button', () => {
  it('points at an element that exists, open or closed', () => {
    act(() =>
      root.render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <GuestOrderSection
            currency="USD"
            locale="en"
            orderId={order.id}
            orderKey="a-key"
            stripeConfigured
          />
        </NextIntlClientProvider>,
      ),
    )
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-controls]',
    )
    // Control: the disclosure button is drawn.
    expect(button, 'the details button').not.toBeNull()
    const target = () =>
      container.querySelector(`[id="${button!.getAttribute('aria-controls')}"]`)
    const states: string[] = []
    for (let i = 0; i < 2; i += 1) {
      const expanded = button!.getAttribute('aria-expanded')
      states.push(
        `expanded=${expanded}: target ${target() ? 'found' : 'missing'}`,
      )
      act(() => button!.click())
    }
    // Control: the click toggled the details both ways.
    expect(states.some((s) => s.startsWith('expanded=true'))).toBe(true)
    expect(states.some((s) => s.startsWith('expanded=false'))).toBe(true)
    expect
      .soft(
        states.every((s) => s.endsWith('found')),
        `aria-controls target by state: ${states.join('; ')}`,
      )
      .toBe(true)
  })
})

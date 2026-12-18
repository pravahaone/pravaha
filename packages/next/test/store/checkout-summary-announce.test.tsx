// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, type ComponentProps } from 'react'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { getStoreMessages } from '@pravahaone/payload-store/messages'

import { CheckoutSummary } from '../../src/store/checkout-summary'

/**
 * A screen reader hears why the order cannot be priced and the new total. A
 * live region is announced only when it was already on the page before its
 * text changed.
 */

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

type Props = ComponentProps<typeof CheckoutSummary>

const draw = (props: Partial<Props>) =>
  act(() =>
    root.render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <CheckoutSummary
          couponCode=""
          format={(amount) => `$${(amount / 100).toFixed(2)}`}
          loading={false}
          onCouponChange={() => {}}
          refused={null}
          response={null}
          {...props}
        />
      </NextIntlClientProvider>,
    ),
  )

/** The live regions on the page now, as elements. */
const liveRegions = () => [
  ...container.querySelectorAll('[aria-live], [role="alert"], [role="status"]'),
]

const quote = (total: number) =>
  ({
    coupon: null,
    couponRefusal: null,
    quote: {
      discounts: [],
      shipping: { amount: 400, available: true, label: 'Domestic' },
      subtotal: total - 400,
      tax: { amount: 0, included: false },
      total,
    },
  }) as unknown as Props['response']

const REASON = 'One item is out of stock.'

describe('the checkout summary and a screen reader', () => {
  it('says the refusal in a region that was watched before it came', () => {
    draw({ loading: true })
    const before = liveRegions()
    draw({ loading: false, refused: REASON })
    // Control: the reason is on the page.
    expect(container.textContent).toContain(REASON)
    expect
      .soft(
        before.some(
          (region) =>
            region.isConnected && region.textContent?.includes(REASON),
        ),
        'the reason lands in a live region that was on the page while it was pricing',
      )
      .toBe(true)
  })

  it('announces a changed total', () => {
    draw({ response: quote(2400) })
    draw({ response: quote(4800) })
    // Control: the new total is shown.
    expect(container.textContent).toContain('$48.00')
    expect
      .soft(
        liveRegions().some((region) => region.textContent?.includes('$48.00')),
        'the total is inside a live region',
      )
      .toBe(true)
  })

  it('announces the quantity between the minus and plus buttons', () => {
    // checkout.tsx needs the whole cart provider; its quantity span is read
    // from the file as it stands.
    const source = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../../src/store/checkout.tsx',
      ),
      'utf8',
    )
    const span = source.match(/<span[^>]*>\s*\{item\.quantity\}\s*<\/span>/)
    expect(span, 'the quantity span').not.toBeNull()
    expect
      .soft(span![0], 'the quantity span has aria-live')
      .toMatch(/aria-live/)
  })
})

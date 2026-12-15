import { afterEach, describe, expect, it, vi } from 'vitest'

import { getGuestCartSecret } from '../../src/store/store-provider'

/** A browser whose `localStorage` holds `entries`. */
const browserHolding = (entries: Record<string, string>) => {
  const stored = new Map(Object.entries(entries))
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      removeItem: (key: string) => stored.delete(key),
      setItem: (key: string, value: string) => stored.set(key, value),
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("the guest cart's secret in the browser", () => {
  it("is read under the store's own name", () => {
    browserHolding({ 'store:cart': '12', 'store:cart_secret': 'ours' })
    expect(getGuestCartSecret()).toBe('ours')
  })

  it("is not what a site's own script keeps under a plain `cart`", () => {
    browserHolding({ cart: '99', cart_secret: 'theirs' })
    expect(getGuestCartSecret()).toBeUndefined()
  })
})

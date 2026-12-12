import { describe, expect, it } from 'vitest'

import { needsSession } from '@/lib/auth/protected-routes'

describe('needsSession', () => {
  it('gates an area and everything beneath it, never a longer sibling', () => {
    expect(needsSession('/account')).toBe(true)
    expect(needsSession('/account/security')).toBe(true)
    // A guest checks out, and opens their order by its link.
    expect(needsSession('/store/checkout')).toBe(false)
    expect(needsSession('/store/orders/1')).toBe(false)
    expect(needsSession('/accounting')).toBe(false)
    expect(needsSession('/store')).toBe(false)
    expect(needsSession('/store/products/a-book')).toBe(false)
    expect(needsSession('/events/check-in')).toBe(true)
    expect(needsSession('/events/check-in/RSV-0A1B2C-1a2b3c4d')).toBe(true)
    expect(needsSession('/events')).toBe(false)
    expect(needsSession('/events/a-workshop')).toBe(false)
    expect(needsSession('/stays/check-in')).toBe(true)
    expect(needsSession('/stays/check-in/7/12')).toBe(true)
    expect(needsSession('/stays')).toBe(false)
    // A visitor's stay, opened by its link's key, which the page checks.
    expect(needsSession('/stays/01a2b3c4')).toBe(false)
  })

  it('leaves the pages an email link lands on open', () => {
    expect(needsSession('/account/add-email')).toBe(false)
    expect(needsSession('/account/revert-email')).toBe(false)
    expect(needsSession('/account/merge/confirm')).toBe(false)
    expect(needsSession('/account/invitation')).toBe(false)
    expect(needsSession('/account/which-address')).toBe(false)
    expect(needsSession('/account/delete-account/confirm')).toBe(false)
    expect(needsSession('/account/delete-account')).toBe(true)
    expect(needsSession('/account/merge')).toBe(true)
  })

  it('lets a ticket link with its key through, for the page to check', () => {
    const ticket = '/events/check-in/RSV-0A1B2C-1a2b3c4d'
    expect(needsSession(ticket, new URLSearchParams({ k: 'a-key' }))).toBe(
      false,
    )
    expect(needsSession(ticket, new URLSearchParams({ view: 'ticket' }))).toBe(
      true,
    )
    expect(needsSession('/account', new URLSearchParams({ k: 'a-key' }))).toBe(
      true,
    )
  })
})

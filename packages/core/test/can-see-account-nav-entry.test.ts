import { describe, expect, it } from 'vitest'

import { canSeeAccountNavEntry } from '../src/react/can-see-account-nav-entry'

const member = { capabilities: ['example.desk'] }

describe('who sees a navigation entry', () => {
  it('shows an entry with no capability to everyone, signed in or not', () => {
    expect(canSeeAccountNavEntry(null, {})).toBe(true)
    expect(canSeeAccountNavEntry(member, {})).toBe(true)
  })

  it('shows an entry with one capability only to who holds it', () => {
    expect(canSeeAccountNavEntry(member, { capability: 'example.desk' })).toBe(
      true,
    )
    expect(canSeeAccountNavEntry(member, { capability: 'example.other' })).toBe(
      false,
    )
    expect(canSeeAccountNavEntry(null, { capability: 'example.desk' })).toBe(
      false,
    )
  })

  it('shows an entry with several capabilities to who holds any of them', () => {
    const capability = ['example.other', 'example.desk'] as const
    expect(canSeeAccountNavEntry(member, { capability })).toBe(true)
    expect(canSeeAccountNavEntry({ capabilities: [] }, { capability })).toBe(
      false,
    )
  })
})

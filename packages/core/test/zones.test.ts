import { describe, expect, it } from 'vitest'

import { sameZone } from '../src/react/reader-zone'

describe('two zone names', () => {
  it('are one zone under an old alias, or where they keep the same offsets', () => {
    expect(sameZone('Asia/Calcutta', 'Asia/Kolkata')).toBe(true)
    expect(sameZone('Europe/London', 'Europe/London')).toBe(true)
    expect(sameZone('Europe/London', 'Asia/Tokyo')).toBe(false)
    expect(sameZone('America/Chicago', 'America/New_York')).toBe(false)
  })
})

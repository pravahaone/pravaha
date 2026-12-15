import { describe, expect, it } from 'vitest'

import { isSameTimezone } from '../src/react/use-reader-zone'

describe('two zone names', () => {
  it('are one zone under an old alias, or where they keep the same offsets', () => {
    expect(isSameTimezone('Asia/Calcutta', 'Asia/Kolkata')).toBe(true)
    expect(isSameTimezone('Europe/London', 'Europe/London')).toBe(true)
    expect(isSameTimezone('Europe/London', 'Asia/Tokyo')).toBe(false)
    expect(isSameTimezone('America/Chicago', 'America/New_York')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'

import { onClock } from '../../src/reservation/house-clock'

describe("the stay request's dates", () => {
  it("are read on the house's clock, not the browser's", () => {
    // Ten in the morning in Chicago and in Kolkata, wherever it was typed.
    expect(onClock('2026-12-10T10:00', 'America/Chicago')).toBe(
      '2026-12-10T16:00:00.000Z',
    )
    expect(onClock('2026-12-10T10:00', 'Asia/Kolkata')).toBe(
      '2026-12-10T04:30:00.000Z',
    )
  })
})

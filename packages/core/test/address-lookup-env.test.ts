import { describe, expect, it } from 'vitest'

import { describeAddressLookup, formatConfigReport } from '../src/env'

describe('the address lookup report', () => {
  it('says whether the key is set, never the key, and turns CASS on for the exact word alone', () => {
    const key = 'AIza-the-browser-key'
    const report = describeAddressLookup({
      NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS: 'TRUE',
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: key,
    })
    expect(report.entries.map((entry) => entry.value)).toEqual([
      '(set)',
      'false',
    ])
    expect(formatConfigReport([report]).join('\n')).not.toContain(key)
    expect(
      describeAddressLookup({ NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS: 'true' })
        .entries[1]?.value,
    ).toBe('true')
  })
})

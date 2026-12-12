import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  describeAddressLookup,
  formatConfigReport,
  googleAddressUspsCass,
} from '../src/env'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the address lookup report', () => {
  it('says whether the key is set, never the key, and turns CASS on with the word true alone', () => {
    const key = 'AIza-the-browser-key'
    const report = describeAddressLookup({
      NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS: 'nope',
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
    // A billed check: the 1 or yes another switch takes does not start it.
    for (const habit of ['Yes', '1', 'on']) {
      expect(
        describeAddressLookup({ NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS: habit })
          .entries[1]?.value,
      ).toBe('false')
      vi.stubEnv('NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS', habit)
      expect(googleAddressUspsCass()).toBe(false)
    }
  })
})

import { afterEach, describe, expect, it } from 'vitest'

import { defaultCountry, describeDefaultCountry } from '../src/env'

const ORIGINAL = process.env.DEFAULT_COUNTRY

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.DEFAULT_COUNTRY
  else process.env.DEFAULT_COUNTRY = ORIGINAL
})

describe('defaultCountry', () => {
  it('falls back to US and uppercases a known code', () => {
    delete process.env.DEFAULT_COUNTRY
    expect(defaultCountry()).toBe('US')
    process.env.DEFAULT_COUNTRY = 'in'
    expect(defaultCountry()).toBe('IN')
  })

  it('ignores an unknown code and says so in the report', () => {
    process.env.DEFAULT_COUNTRY = 'XX'
    expect(defaultCountry()).toBe('US')
    const domain = describeDefaultCountry(process.env)
    expect(domain.warnings.length).toBeGreaterThan(0)
    expect(domain.entries[0]?.envVar).toBe('DEFAULT_COUNTRY')
  })
})

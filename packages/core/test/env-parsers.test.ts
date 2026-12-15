import { describe, expect, it } from 'vitest'

import {
  getRuntimezone,
  parseEnvBoolean,
  parseEnvCount,
  parseEnvList,
  parseEnvNumber,
  parseEnvRedirectPath,
  parseEnvTimezone,
} from '../src/env/parsers'

describe('the parsers a site reads its environment with', () => {
  it('reads a list, a number, a switch and a zone, and leaves a typo undefined', () => {
    expect(parseEnvList(' a, ,b ,')).toEqual(['a', 'b'])
    expect(parseEnvList(undefined)).toEqual([])
    expect(parseEnvNumber(' 45 ')).toBe(45)
    for (const raw of [undefined, '', ' ', 'forty']) {
      expect(parseEnvNumber(raw), raw).toBeUndefined()
    }
    expect([
      parseEnvBoolean('Yes'),
      parseEnvBoolean('on'),
      parseEnvBoolean('1'),
    ]).toEqual([true, true, true])
    expect([
      parseEnvBoolean('false'),
      parseEnvBoolean('OFF'),
      parseEnvBoolean('0'),
    ]).toEqual([false, false, false])
    expect(parseEnvBoolean('ture')).toBeUndefined()
    expect(parseEnvCount(' 6 ')).toBe(6)
    for (const raw of ['0', '-3', '1.5', 'soon', '', undefined]) {
      expect(parseEnvCount(raw), String(raw)).toBeUndefined()
    }
    expect(parseEnvTimezone(' America/New_York ')).toBe('America/New_York')
    expect(parseEnvTimezone('UTC')).toBe('UTC')
    expect(parseEnvTimezone('America/New_Yrok')).toBeUndefined()
    // Another name for a listed zone is the listed one, whichever ICU lists.
    const kolkata = parseEnvTimezone('Asia/Kolkata')
    expect(Intl.supportedValuesOf('timeZone')).toContain(kolkata)
    expect(parseEnvTimezone('us/central')).toBe('America/Chicago')
  })

  it('keeps a same-origin path, with its query and hash, and nothing that leaves the site', () => {
    expect(parseEnvRedirectPath(' /account?tab=security#passkeys ')).toBe(
      '/account?tab=security#passkeys',
    )
    for (const raw of [
      undefined,
      '',
      '   ',
      '/',
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/%2F%2Fevil.example',
      '/javascript:alert(1)',
      'account',
    ]) {
      expect(parseEnvRedirectPath(raw), raw).toBeUndefined()
    }
  })
})

describe('a zone as this runtime names it', () => {
  it('names a zone the runtime knows, and none it does not', () => {
    expect(getRuntimezone('UTC')).toBe('UTC')
    expect(getRuntimezone('America/Chicago')).toBe('America/Chicago')
    expect(getRuntimezone('Nowhere/Atlantis')).toBeUndefined()
  })
})

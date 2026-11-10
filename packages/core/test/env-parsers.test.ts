import { describe, expect, it } from 'vitest'

import {
  runtimeZoneOf,
  envBoolean,
  envCount,
  envList,
  envNumber,
  envRedirectPath,
  envZone,
} from '../src/env/parsers'

describe('the parsers a site reads its environment with', () => {
  it('reads a list, a number, a switch and a zone, and leaves a typo undefined', () => {
    expect(envList(' a, ,b ,')).toEqual(['a', 'b'])
    expect(envList(undefined)).toEqual([])
    expect(envNumber(' 45 ')).toBe(45)
    for (const raw of [undefined, '', ' ', 'forty']) {
      expect(envNumber(raw), raw).toBeUndefined()
    }
    expect([envBoolean('Yes'), envBoolean('on'), envBoolean('1')]).toEqual([
      true,
      true,
      true,
    ])
    expect([envBoolean('false'), envBoolean('OFF'), envBoolean('0')]).toEqual([
      false,
      false,
      false,
    ])
    expect(envBoolean('ture')).toBeUndefined()
    expect(envCount(' 6 ')).toBe(6)
    for (const raw of ['0', '-3', '1.5', 'soon', '', undefined]) {
      expect(envCount(raw), String(raw)).toBeUndefined()
    }
    expect(envZone(' America/New_York ')).toBe('America/New_York')
    expect(envZone('UTC')).toBe('UTC')
    expect(envZone('America/New_Yrok')).toBeUndefined()
    // Another name for a listed zone is the listed one, whichever ICU lists.
    const kolkata = envZone('Asia/Kolkata')
    expect(Intl.supportedValuesOf('timeZone')).toContain(kolkata)
    expect(envZone('us/central')).toBe('America/Chicago')
  })

  it('keeps a same-origin path, with its query and hash, and nothing that leaves the site', () => {
    expect(envRedirectPath(' /account?tab=security#passkeys ')).toBe(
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
      expect(envRedirectPath(raw), raw).toBeUndefined()
    }
  })
})

describe('a zone as this runtime names it', () => {
  it('names a zone the runtime knows, and none it does not', () => {
    expect(runtimeZoneOf('UTC')).toBe('UTC')
    expect(runtimeZoneOf('America/Chicago')).toBe('America/Chicago')
    expect(runtimeZoneOf('Nowhere/Atlantis')).toBeUndefined()
  })
})

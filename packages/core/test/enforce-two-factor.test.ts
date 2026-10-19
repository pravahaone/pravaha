import { afterEach, describe, expect, it } from 'vitest'

import { describeAccess, enforceTwoFactor } from '../src/env'

const original = { ...process.env }
afterEach(() => {
  process.env = { ...original }
})

const env = (values: Record<string, string | undefined>) => {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

describe('enforceTwoFactor', () => {
  it('is on in production and off elsewhere when nothing says otherwise', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    expect(enforceTwoFactor(undefined)).toBe(true)
    env({ NODE_ENV: 'development' })
    expect(enforceTwoFactor(undefined)).toBe(false)
    env({ NODE_ENV: 'test' })
    expect(enforceTwoFactor(undefined)).toBe(false)
    env({ NODE_ENV: undefined })
    expect(enforceTwoFactor(undefined)).toBe(false)
  })

  it('takes the config over the default, and the environment over the config', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    expect(enforceTwoFactor(false)).toBe(false)
    env({ NODE_ENV: 'development' })
    expect(enforceTwoFactor(true)).toBe(true)

    env({ ENFORCE_TWO_FACTOR: 'false', NODE_ENV: 'production' })
    expect(enforceTwoFactor(true)).toBe(false)
    env({ ENFORCE_TWO_FACTOR: 'true', NODE_ENV: 'development' })
    expect(enforceTwoFactor(false)).toBe(true)
  })

  it('ignores a value it cannot read: a typo must not switch it off', () => {
    env({ ENFORCE_TWO_FACTOR: 'nope', NODE_ENV: 'production' })
    expect(enforceTwoFactor(undefined)).toBe(true)
    const report = describeAccess({
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(report.entries[0]).toMatchObject({ source: 'invalid' })
    expect(report.warnings).toHaveLength(1)
  })
})

describe('the boot report', () => {
  it('warns when a production build does not enforce it, however that came about', () => {
    env({ ENFORCE_TWO_FACTOR: 'false', NODE_ENV: 'production' })
    const byEnv = describeAccess({
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(byEnv.warnings.map((warning) => warning.message).join(' ')).toMatch(
      /NOT enforced/,
    )

    env({ ENFORCE_TWO_FACTOR: undefined })
    const byConfig = describeAccess({
      configured: false,
      denyByDefault: 'report',
    })({})
    expect(byConfig.warnings).toHaveLength(1)
    expect(byConfig.entries[0]?.note).toMatch(/pravaha\.config\.ts/)
  })

  it('says nothing when it is enforced in production, or off in development', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    const on = describeAccess({
      configured: undefined,
      denyByDefault: 'enforce',
    })({})
    expect(on.warnings).toEqual([])
    expect(on.entries[0]?.value).toMatch(/^enforced/)
    expect(on.entries[0]?.note).toMatch(/on in production, off elsewhere/)
    expect(on.entries[1]?.value).toBe('enforce')

    env({ NODE_ENV: 'development' })
    const off = describeAccess({
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(off.warnings).toEqual([])
    expect(off.entries[0]?.value).toMatch(/^not enforced/)
  })
})

import { afterEach, describe, expect, it } from 'vitest'

import { describeAccess, shouldEnforceTwoFactor } from '../src/env'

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

const AGENTS_OFF = {
  agents: { delete: [], publish: [], read: [], write: [] },
  mounted: () => false,
}

describe('shouldEnforceTwoFactor', () => {
  it('is on in production and off elsewhere when nothing says otherwise', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(true)
    env({ NODE_ENV: 'development' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(false)
    env({ NODE_ENV: 'test' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(false)
    env({ NODE_ENV: undefined })
    expect(shouldEnforceTwoFactor(undefined)).toBe(false)
  })

  it('takes the config over the default, and the environment over the config', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    expect(shouldEnforceTwoFactor(false)).toBe(false)
    env({ NODE_ENV: 'development' })
    expect(shouldEnforceTwoFactor(true)).toBe(true)

    env({ ENFORCE_TWO_FACTOR: 'false', NODE_ENV: 'production' })
    expect(shouldEnforceTwoFactor(true)).toBe(false)
    env({ ENFORCE_TWO_FACTOR: 'true', NODE_ENV: 'development' })
    expect(shouldEnforceTwoFactor(false)).toBe(true)
  })

  it('reads yes and no as every other switch does', () => {
    env({ ENFORCE_TWO_FACTOR: 'yes', NODE_ENV: 'development' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(true)
    env({ ENFORCE_TWO_FACTOR: 'No', NODE_ENV: 'production' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(false)
  })

  it('ignores a value it cannot read: a typo must not switch it off', () => {
    env({ ENFORCE_TWO_FACTOR: 'nope', NODE_ENV: 'production' })
    expect(shouldEnforceTwoFactor(undefined)).toBe(true)
    const report = describeAccess({
      ...AGENTS_OFF,
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(report.entries[0]).toMatchObject({ source: 'invalid' })
    expect(report.warnings).toHaveLength(1)
  })
})

describe('the boot report', () => {
  it('says what an agent reaches, and whether the endpoint is mounted', () => {
    const agents = {
      delete: [],
      publish: ['posts'],
      read: ['tags', 'media'],
      write: ['posts'],
    }
    const line = (mounted: boolean) =>
      describeAccess({
        agents,
        configured: undefined,
        denyByDefault: 'enforce',
        mounted: () => mounted,
      })({}).entries[2]?.value
    expect(line(true)).toBe(
      'write posts; read tags, media; publish posts; delete none at /api/mcp',
    )
    expect(line(false)).toMatch(/not mounted/)
    expect(
      describeAccess({
        ...AGENTS_OFF,
        configured: undefined,
        denyByDefault: 'enforce',
      })({}).entries[2]?.value,
    ).toBe('off')
  })

  it('warns when a production build does not enforce it, however that came about', () => {
    env({ ENFORCE_TWO_FACTOR: 'false', NODE_ENV: 'production' })
    const byEnv = describeAccess({
      ...AGENTS_OFF,
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(byEnv.warnings.map((warning) => warning.message).join(' ')).toMatch(
      /NOT enforced/,
    )

    env({ ENFORCE_TWO_FACTOR: undefined })
    const byConfig = describeAccess({
      ...AGENTS_OFF,
      configured: false,
      denyByDefault: 'report',
    })({})
    expect(byConfig.warnings).toHaveLength(1)
    expect(byConfig.entries[0]?.note).toMatch(/pravaha\.config\.ts/)
  })

  it('says nothing when it is enforced in production, or off in development', () => {
    env({ ENFORCE_TWO_FACTOR: undefined, NODE_ENV: 'production' })
    const on = describeAccess({
      ...AGENTS_OFF,
      configured: undefined,
      denyByDefault: 'enforce',
    })({})
    expect(on.warnings).toEqual([])
    expect(on.entries[0]?.value).toMatch(/^enforced/)
    expect(on.entries[0]?.note).toMatch(/on in production, off elsewhere/)
    expect(on.entries[1]?.value).toBe('enforce')

    env({ NODE_ENV: 'development' })
    const off = describeAccess({
      ...AGENTS_OFF,
      configured: undefined,
      denyByDefault: 'report',
    })({})
    expect(off.warnings).toEqual([])
    expect(off.entries[0]?.value).toMatch(/^not enforced/)
  })
})

import { describe, expect, it } from 'vitest'

import { seedRefusal } from '@/cli/seed-guard'

describe('the seed, which clears every collection first', () => {
  it('runs outside production', () => {
    expect(seedRefusal({})).toBeNull()
    expect(seedRefusal({ NODE_ENV: 'development' })).toBeNull()
    expect(seedRefusal({ NODE_ENV: 'test' })).toBeNull()
  })

  it('refuses in production, and a habitual "true" does not open it', () => {
    expect(seedRefusal({ NODE_ENV: 'production' })).toMatch(
      /PRAVAHA_ALLOW_SEED/,
    )
    expect(
      seedRefusal({ PRAVAHA_ALLOW_SEED: 'true', NODE_ENV: 'production' }),
    ).toMatch(/PRAVAHA_ALLOW_SEED/)
  })

  it('runs in production when the site says it means it', () => {
    expect(
      seedRefusal({
        PRAVAHA_ALLOW_SEED: 'wipe-and-seed',
        NODE_ENV: 'production',
      }),
    ).toBeNull()
  })
})

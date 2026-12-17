import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROOT } from './reach'

/**
 * The seed's last advice, "Restart the dev server ... `rm -rf .next && pnpm
 * dev`", holds on a development run only. With
 * PRAVAHA_ALLOW_SEED=wipe-and-seed the seed also loads a new site in
 * production, where it is not given.
 */

describe('the advice the seed ends with', () => {
  it('names `pnpm dev` only on a development run', () => {
    const seed = readFileSync(
      join(ROOT, 'apps/starter/src/seed/seed.ts'),
      'utf8',
    )
    const guard = readFileSync(
      join(ROOT, 'apps/starter/src/cli/seed-guard.ts'),
      'utf8',
    )
    expect(guard, 'the seed may run in production with the switch').toMatch(
      /wipe-and-seed/,
    )
    const at = seed.indexOf('Restart the dev server')
    expect(at, 'the advice is there').toBeGreaterThan(0)
    // The statement the advice is in, and what comes before it in its function.
    const before = seed.slice(Math.max(0, seed.lastIndexOf('\n}\n', at)), at)
    const guarded =
      /NODE_ENV|isDevelopment|process\.env\.PRAVAHA_ALLOW_SEED|if \(/.test(
        before.slice(before.lastIndexOf('Seeded database successfully')),
      )
    expect
      .soft(
        guarded,
        `printed after every seed, with no check of where it runs: ${seed.slice(at, at + 110).replace(/\s+/g, ' ')}`,
      )
      .toBe(true)
  })
})

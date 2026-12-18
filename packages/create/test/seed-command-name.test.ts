import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROOT } from './reach'

/**
 * Skip messages and an error in the starter's tests name the seed command.
 * Either a `seed` script exists, or no message names `pnpm seed`.
 */

describe('`pnpm seed`', () => {
  it('is a script, or no message names it', () => {
    const scripts = (path: string) =>
      Object.keys(
        JSON.parse(readFileSync(join(ROOT, path), 'utf8')).scripts ?? {},
      )
    const hasSeed =
      scripts('package.json').includes('seed') ||
      scripts('apps/starter/package.json').includes('seed')
    let named: string[] = []
    try {
      named = execFileSync(
        'git',
        ['grep', '-n', 'pnpm seed`', '--', 'apps/starter'],
        { cwd: ROOT, encoding: 'utf8' },
      )
        .split('\n')
        .filter(Boolean)
    } catch {
      named = []
    }
    expect
      .soft(
        hasSeed || named.length === 0,
        `no seed script; ${named.length} lines name \`pnpm seed\`: ${named.map((line) => line.split(':').slice(0, 2).join(':')).join(', ')}`,
      )
      .toBe(true)
  })
})

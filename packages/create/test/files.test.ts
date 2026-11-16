import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { closureOf, MODULES } from '../src/catalog'
import { classify, SITE_WRITES, PACKED, SCAFFOLD_WRITES } from '../src/files'
import { packagesReached, PLATFORM, ROOT, SCOPE } from './reach'

const APP = join(ROOT, 'apps/starter')

/** The reference app's tracked files, relative to it. */
const tracked = execFileSync('git', ['ls-files'], {
  cwd: APP,
  encoding: 'utf8',
})
  .split('\n')
  .filter(Boolean)

// Classifying throws on a file nothing names, so a file the reference app
// gains fails here, at load, until it is classified.
const classified = tracked.map((path) => ({
  file: classify(path, readFileSync(join(APP, path), 'utf8')),
  path,
}))

/** What a site that installs `module` and what it needs may reach. */
const allowed = (module: keyof typeof MODULES) =>
  new Set<string>([
    ...PLATFORM,
    ...closureOf([module]).map((name) =>
      MODULES[name].package.slice(SCOPE.length),
    ),
  ])

describe("the reference app's files", () => {
  it('refuse a file nothing names', () => {
    expect(() => classify('src/unnamed.ts', '')).toThrow(/not classified/)
  })

  it('are of every kind', () => {
    const kinds = new Set(
      classified.map(({ file }) =>
        file.kind === 'written' ? `written-${file.owner}` : file.kind,
      ),
    )
    expect([...kinds].sort()).toEqual([
      'packed',
      'reference',
      'written-scaffold',
      'written-site',
    ])
  })

  it('include every file the scaffold names', () => {
    for (const path of [
      ...SCAFFOLD_WRITES,
      ...SITE_WRITES,
      ...Object.keys(PACKED),
    ]) {
      expect(tracked, path).toContain(path)
    }
  })

  it('reach, when packed, only the modules their module installs', () => {
    for (const { file, path } of classified) {
      if (file.kind !== 'packed' || !/\.(ts|tsx)$/.test(path)) continue
      const reached = [...packagesReached(join(APP, path))]
      const outside = reached.filter((name) => !allowed(file.module).has(name))
      expect(outside, `${path} (${file.module})`).toEqual([])
    }
  })

  it('give every module with pages a route', () => {
    for (const [name, module] of Object.entries(MODULES)) {
      if (module.views.length === 0) continue
      expect(
        classified.some(
          ({ file }) => file.kind === 'packed' && file.module === name,
        ),
        name,
      ).toBe(true)
    }
  })
})

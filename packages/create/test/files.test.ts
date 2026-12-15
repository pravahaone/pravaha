import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { getClosure, MODULES } from '../src/catalog'
import {
  classifyAppFile,
  SITE_WRITES,
  PACKED,
  SCAFFOLD_WRITES,
} from '../src/files'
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
  file: classifyAppFile(path, readFileSync(join(APP, path), 'utf8')),
  path,
}))

/** What a site that installs `module` and what it needs may reach. */
const allowed = (module: keyof typeof MODULES) =>
  new Set<string>([
    ...PLATFORM,
    ...getClosure([module]).map((name) =>
      MODULES[name].package.slice(SCOPE.length),
    ),
  ])

describe("the reference app's files", () => {
  it('refuse a file nothing names', () => {
    expect(() => classifyAppFile('src/unnamed.ts', '')).toThrow(
      /not classified/,
    )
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

describe("the site's origin in next.config.ts", () => {
  it("is read by core's reader, in the scaffold and the starter alike", async () => {
    const { buildNextConfigFile } = await import('../src/configs')
    const starter = readFileSync(
      join(ROOT, 'apps/starter/next.config.ts'),
      'utf8',
    )
    for (const config of [
      buildNextConfigFile(new Set(), { workspace: false }),
      starter,
    ]) {
      expect(config).toContain(
        "import { getServerUrlFrom } from '@pravahaone/core/server-url'",
      )
      expect(config).not.toContain('process.env.VERCEL_URL')
      // HTTPS only, on every host, not just where Vercel adds it.
      expect(config).toContain("key: 'Strict-Transport-Security'")
    }
  })
})

describe('the proxy and the adapters a site keeps', () => {
  // A fix to the session gate, the locale prefixing or the reading of a
  // variable reaches a site made earlier only if these files hold none.
  it('name the adapters and leave the rest to the packages', () => {
    for (const path of [
      'src/proxy.ts',
      'src/adapters/database.ts',
      'src/adapters/delivery.ts',
      'src/adapters/storage.ts',
      'src/adapters/wallets.ts',
    ]) {
      expect(PACKED, path).toHaveProperty([path])
      const source = readFileSync(join(APP, path), 'utf8')
      expect(source, path).not.toContain('process.env')
      expect(source, path).not.toContain('NextResponse')
      expect(source.split('\n').length, path).toBeLessThan(40)
    }
  })
})

import { describe, expect, it } from 'vitest'

import { getClosure, MODULE_NAMES } from '../src/catalog'
import { getSiteDependencies } from '../src/site'
import { SCOPE } from './reach'
import { folderOf, readManifest } from './workspace'

/** The scaffold, and every package of the platform a site may list. */
const PUBLISHED = [
  `${SCOPE}create`,
  ...getSiteDependencies(new Set(getClosure(MODULE_NAMES)), true).filter(
    (name) => name.startsWith(SCOPE),
  ),
]

describe('what a site outside the workspace installs', () => {
  for (const name of PUBLISHED) {
    it(`${name} is a package a registry takes`, () => {
      const folder = folderOf(name)
      const manifest = readManifest(folder)
      expect(manifest.private).toBeUndefined()
      expect(manifest.publishConfig?.access).toBe('public')
      expect(manifest.files?.length).toBeGreaterThan(0)
      expect(manifest.engines?.node).toBeDefined()
      expect(manifest.bugs).toMatch(/\/issues$/)
      expect(manifest.keywords).toContain('pravaha')
      // The word npm lists Payload's plugins by is a plugin's alone.
      expect(manifest.keywords?.includes('payload-plugin'), name).toBe(
        name.startsWith(`${SCOPE}payload-`),
      )
      // From its own repository's root: the plugins' is mounted here.
      expect(manifest.repository?.directory).toBe(
        folder.replace(/^plugins\//, ''),
      )
      // An exact range would hold a site to one patch release of each.
      for (const ranges of [manifest.dependencies, manifest.peerDependencies]) {
        for (const [dependency, range] of Object.entries(ranges ?? {})) {
          if (range.startsWith('workspace:')) {
            expect(range, dependency).toBe('workspace:^')
          }
        }
      }
    })
  }
})

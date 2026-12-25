import { describe, expect, it } from 'vitest'

import { getClosure, MODULE_NAMES } from '../src/catalog'
import { getSiteDependencies } from '../src/site'
import { SCOPE } from './reach'
import { folderOf, readManifest, repositoryFolderOf } from './workspace'

/** The scaffold under both its names, and every package of the platform a site may list. */
const PUBLISHED = [
  `${SCOPE}create`,
  'create-pravahaone',
  ...getSiteDependencies(new Set(getClosure(MODULE_NAMES)), true).filter(
    (name) => name.startsWith(SCOPE),
  ),
]

describe('the scaffold without the scope', () => {
  it('has the scaffold as its one dependency, at the version of both', () => {
    const manifest = readManifest(folderOf('create-pravahaone'))
    expect(manifest.dependencies).toEqual({ [`${SCOPE}create`]: 'workspace:*' })
    expect(manifest.version).toBe(
      readManifest(folderOf(`${SCOPE}create`)).version,
    )
  })
})

describe('what a site outside the workspace installs', () => {
  for (const name of PUBLISHED) {
    it(`${name} is a package a registry takes`, () => {
      // A plugin's is the one the registry gave the reference app.
      const manifest = readManifest(folderOf(name))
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
      // From its own repository's root: the plugins have their own.
      expect(manifest.repository?.directory).toBe(repositoryFolderOf(name))
      // Each of the platform's packages is named at one exact version: a
      // package of the workspace as `workspace:*`, which a packed manifest
      // holds as the version, and a plugin, which a registry gives, as its
      // own manifest names the others. A range would let a site hold two.
      for (const ranges of [manifest.dependencies, manifest.peerDependencies]) {
        for (const [dependency, range] of Object.entries(ranges ?? {})) {
          if (range.startsWith('workspace:')) {
            expect(range, dependency).toBe('workspace:*')
          } else if (dependency.startsWith(SCOPE)) {
            expect(range, dependency).toMatch(/^\d+\.\d+\.\d+$/)
          }
        }
      }
    })
  }
})

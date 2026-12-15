import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  getClosure,
  MODULE_NAMES,
  getModuleForView,
  MODULES,
} from '../src/catalog'
import { ROOT } from './reach'

/** The packages that are not modules a site chooses: the platform's and the kit's. */
const PLATFORM = new Set(
  ['core', 'next', 'payload-fields', 'shared', 'theme', 'ui'].map(
    (name) => `@pravahaone/${name}`,
  ),
)

/** A module by its package's name. */
const MODULE_OF = new Map(
  MODULE_NAMES.map((name) => [MODULES[name].package as string, name]),
)

describe('the catalog', () => {
  it('names, for each module, the modules its package declares', () => {
    for (const name of MODULE_NAMES) {
      const manifest = JSON.parse(
        readFileSync(
          join(
            ROOT,
            'apps/starter/node_modules',
            MODULES[name].package,
            'package.json',
          ),
          'utf8',
        ),
      ) as {
        dependencies?: Record<string, string>
        name: string
        peerDependencies?: Record<string, string>
      }
      expect(manifest.name).toBe(MODULES[name].package)
      const declared = Object.keys({
        ...manifest.dependencies,
        ...manifest.peerDependencies,
      })
        .filter((dependency) => dependency.startsWith('@pravahaone/'))
        .filter((dependency) => !PLATFORM.has(dependency))
        .map((dependency) => MODULE_OF.get(dependency) ?? dependency)
        .sort()
      expect([...MODULES[name].needs].sort(), name).toEqual(declared)
    }
  })

  it('gives every view group of the binding to one module', () => {
    const groups = readdirSync(join(ROOT, 'packages/next/src/views'), {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory() && entry.name !== 'shared')
      .map((entry) => entry.name)
    for (const group of groups)
      expect(getModuleForView(group), group).toBeDefined()
    const named = MODULE_NAMES.flatMap((name) => MODULES[name].views).sort()
    expect(named).toEqual([...groups].sort())
  })

  it('installs the base and what a choice needs', () => {
    expect(getClosure([])).toEqual(['content', 'messaging', 'profile'])
    expect(getClosure(['store'])).toEqual([
      'content',
      'location',
      'messaging',
      'payment',
      'profile',
      'store',
    ])
  })
})

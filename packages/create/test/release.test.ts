import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ROOT } from './reach'

type Manifest = { manifest: Record<string, unknown>; path: string }
type Checks = {
  pluginRefusal: (read: {
    lockfile: string
    manifests: Manifest[]
    registry: string
    version: string
  }) => string | undefined
  registryOf: (npmrc: string) => string
  treeRefusal: (changes: string) => string | undefined
}

// What `pnpm release` refuses, which the script asks before it writes.
const CHECKS = join(ROOT, 'tools/scripts/lib/release-checks.mjs')
const { pluginRefusal, registryOf, treeRefusal } = (await import(
  CHECKS
)) as Checks

const NPM = 'https://registry.npmjs.org/'
const STORE = '@pravahaone/payload-store'

const manifests = (next: Record<string, unknown> = {}): Manifest[] => [
  { manifest: { name: 'pravaha' }, path: 'package.json' },
  {
    manifest: { name: '@pravahaone/core' },
    path: 'packages/core/package.json',
  },
  {
    manifest: {
      dependencies: { '@pravahaone/core': 'workspace:*' },
      devDependencies: { [STORE]: '^0.4.0' },
      name: '@pravahaone/next',
      peerDependencies: { [STORE]: '^0.4.0' },
      ...next,
    },
    path: 'packages/next/package.json',
  },
]

const importer = (path: string, range: string, installed: string) =>
  [
    `  ${path}:`,
    '    dependencies:',
    `      '${STORE}':`,
    `        specifier: ${range}`,
    `        version: ${installed}(react@19.3.1)`,
  ].join('\n')

const lockfile = ({
  importers = [
    importer('apps/starter', '^0.4.0', '0.4.0'),
    importer('packages/next', '^0.4.0', '0.4.0'),
  ],
  packages = [
    `  '${STORE}@0.4.0':`,
    '    resolution: {integrity: sha512-store}',
  ],
} = {}) =>
  ['importers:', '', ...importers, '', 'packages:', '', ...packages, ''].join(
    '\n',
  )

const refusal = (read: { lockfile?: string; manifests?: Manifest[] } = {}) =>
  pluginRefusal({
    lockfile: lockfile(),
    manifests: manifests(),
    registry: NPM,
    version: '0.4.0',
    ...read,
  })

describe('what a release asks of the plugins', () => {
  it('passes plugins that every list and every importer take at the version', () => {
    expect(refusal()).toBeUndefined()
  })

  it('reads each list of a manifest that names a plugin in two', () => {
    const stale = manifests({ devDependencies: { [STORE]: '^0.3.0' } })
    expect(refusal({ manifests: stale })).toMatch(
      /^packages\/next\/package\.json takes @pravahaone\/payload-store at \^0\.3\.0, not \^0\.4\.0/,
    )
  })

  it('refuses a lockfile in which one importer asks another range', () => {
    const importers = [
      importer('apps/starter', '^0.3.0', '0.4.0'),
      importer('packages/next', '^0.4.0', '0.4.0'),
    ]
    expect(refusal({ lockfile: lockfile({ importers }) })).toMatch(
      /does not install @pravahaone\/payload-store at 0\.4\.0/,
    )
  })

  it('refuses a lockfile in which one importer gets another version', () => {
    const importers = [
      importer('apps/starter', '^0.4.0', '0.4.0'),
      importer('packages/next', '^0.4.0', '0.4.1'),
    ]
    expect(refusal({ lockfile: lockfile({ importers }) })).toMatch(
      /does not install/,
    )
  })

  it('refuses a lockfile that has no importer or no entry for the plugin', () => {
    expect(refusal({ lockfile: lockfile({ importers: [] }) })).toMatch(
      /does not install/,
    )
    expect(refusal({ lockfile: lockfile({ packages: [] }) })).toMatch(
      /does not install/,
    )
  })

  it('refuses a plugin that the lockfile takes from another registry', () => {
    const address = `http://127.0.0.1:4873/${STORE}/-/store-0.4.0.tgz`
    const packages = [
      `  '${STORE}@0.4.0':`,
      `    resolution: {integrity: sha512-store, tarball: ${address}}`,
    ]
    expect(refusal({ lockfile: lockfile({ packages }) })).toBe(
      `pnpm-lock.yaml takes ${STORE} from ${address}, not from ${NPM}: run pnpm install against that registry, then commit the lockfile`,
    )
  })

  it('passes an address that the registry itself gives', () => {
    const packages = [
      `  '${STORE}@0.4.0':`,
      `    resolution: {integrity: sha512-store, tarball: ${NPM}${STORE}/-/payload-store-0.4.0.tgz}`,
    ]
    expect(refusal({ lockfile: lockfile({ packages }) })).toBeUndefined()
  })
})

describe('the registry a release holds the plugins to', () => {
  it("is npm's when the workspace names none", () => {
    expect(registryOf('')).toBe(NPM)
  })

  it("is the scope's own before the one for every package", () => {
    const every = 'registry=https://every.example/npm'
    expect(registryOf(every)).toBe('https://every.example/npm/')
    expect(
      registryOf(`${every}\n@pravahaone:registry = https://scope.example/`),
    ).toBe('https://scope.example/')
  })
})

describe('what a release asks of the working tree', () => {
  it('passes a clean tree', () => {
    expect(treeRefusal('')).toBeUndefined()
  })

  it("names the submodule's leftover folder before any other change", () => {
    expect(treeRefusal(' M package.json\n?? plugins/')).toMatch(
      /^plugins\/ is left over/,
    )
    expect(treeRefusal('?? plugins/packages/')).toBe(
      'the working tree has changes',
    )
    expect(treeRefusal(' M package.json')).toBe('the working tree has changes')
  })
})

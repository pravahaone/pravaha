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
      devDependencies: { [STORE]: '0.5.0' },
      name: '@pravahaone/next',
      peerDependencies: { [STORE]: '0.5.0' },
      ...next,
    },
    path: 'packages/next/package.json',
  },
]

// pnpm writes one string where the range is the version it installs.
const project = (path: string, range: string, installed: string) =>
  [
    `\t\t"${path}": {`,
    '\t\t\t"dependencies": {',
    range === installed
      ? `\t\t\t\t"${STORE}": "${installed}",`
      : `\t\t\t\t"${STORE}": {\n\t\t\t\t\t"specifier": "${range}",\n\t\t\t\t\t"version": "${installed}",\n\t\t\t\t},`,
    '\t\t\t},',
    '\t\t},',
  ].join('\n')

const entry = (resolution = '') =>
  [
    `\t\t"${STORE}@0.5.0": {`,
    ...(resolution
      ? [`\t\t\t"resolution": {"tarball": "${resolution}"},`]
      : []),
    '\t\t\t"integrity": "sha512-store",',
    '\t\t},',
  ].join('\n')

// As pnpm writes it: its own document first, then format 13, which is JSON
// with a comma after each last entry.
const lockfile = ({
  packages = [entry()],
  projects = [
    project('apps/starter', '0.5.0', '0.5.0'),
    project('packages/next', '0.5.0', '0.5.0'),
  ],
} = {}) =>
  [
    '---',
    "lockfileVersion: '9.0'",
    '---',
    '{',
    '\t"lockfileVersion": "13.0",',
    '\t"projects": {',
    ...projects,
    '\t},',
    '\t"packages": {',
    ...packages,
    '\t},',
    '}',
    '',
  ].join('\n')

const refusal = (read: { lockfile?: string; manifests?: Manifest[] } = {}) =>
  pluginRefusal({
    lockfile: lockfile(),
    manifests: manifests(),
    registry: NPM,
    version: '0.5.0',
    ...read,
  })

describe('what a release asks of the plugins', () => {
  it('passes plugins that every list and every project take at the version', () => {
    expect(refusal()).toBeUndefined()
  })

  it('reads each list of a manifest that names a plugin in two', () => {
    const stale = manifests({ devDependencies: { [STORE]: '0.4.0' } })
    expect(refusal({ manifests: stale })).toMatch(
      /^packages\/next\/package\.json takes @pravahaone\/payload-store at 0\.4\.0, not 0\.5\.0/,
    )
  })

  it('refuses a range that the version only satisfies', () => {
    const loose = manifests({ peerDependencies: { [STORE]: '^0.5.0' } })
    expect(refusal({ manifests: loose })).toMatch(
      /^packages\/next\/package\.json takes @pravahaone\/payload-store at \^0\.5\.0, not 0\.5\.0/,
    )
  })

  it('refuses a lockfile in which one project asks a range', () => {
    const projects = [
      project('apps/starter', '^0.5.0', '0.5.0'),
      project('packages/next', '0.5.0', '0.5.0'),
    ]
    expect(refusal({ lockfile: lockfile({ projects }) })).toMatch(
      /does not install @pravahaone\/payload-store at 0\.5\.0/,
    )
  })

  it('refuses a lockfile in which one project gets another version', () => {
    const projects = [
      project('apps/starter', '0.5.0', '0.5.0'),
      project('packages/next', '0.5.1', '0.5.1'),
    ]
    expect(refusal({ lockfile: lockfile({ projects }) })).toMatch(
      /does not install/,
    )
  })

  it('refuses a lockfile that has no project or no entry for the plugin', () => {
    expect(refusal({ lockfile: lockfile({ projects: [] }) })).toMatch(
      /does not install/,
    )
    expect(refusal({ lockfile: lockfile({ packages: [] }) })).toMatch(
      /does not install/,
    )
  })

  it('refuses a lockfile that is not in format 13', () => {
    const old = "lockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n"
    expect(refusal({ lockfile: old })).toMatch(/does not install/)
  })

  it('refuses a plugin that the lockfile takes from another registry', () => {
    const address = `http://127.0.0.1:4873/${STORE}/-/store-0.5.0.tgz`
    expect(
      refusal({ lockfile: lockfile({ packages: [entry(address)] }) }),
    ).toBe(
      `pnpm-lock.yaml takes ${STORE} from ${address}, not from ${NPM}: run pnpm install against that registry, then commit the lockfile`,
    )
  })

  it('passes an address that the registry itself gives', () => {
    const address = `${NPM}${STORE}/-/payload-store-0.5.0.tgz`
    expect(
      refusal({ lockfile: lockfile({ packages: [entry(address)] }) }),
    ).toBeUndefined()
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

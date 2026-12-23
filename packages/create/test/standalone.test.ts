import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { writeTemplate } from '../scripts/template'
import { MODULE_NAMES, MODULES, type ModuleName } from '../src/catalog'
import { readRenderers } from '../src/resolve-owned-renderers'
import { scaffold } from '../src/scaffold'
import {
  LINT_PLUGIN,
  LINT_SYNTAX,
  readTemplate,
  STYLESHEET,
} from '../src/template'
import { ROOT } from './reach'
import { folderOf, isPlugin, readManifest, type Manifest } from './workspace'

const TEMPLATE = mkdtempSync(join(tmpdir(), 'pravaha-template-'))
const targets: string[] = []

beforeAll(() => writeTemplate(ROOT, TEMPLATE))
afterAll(() => {
  for (const folder of [TEMPLATE, ...targets]) {
    rmSync(folder, { force: true, recursive: true })
  }
})

/** A site's manifest, whose three maps the scaffold always writes. */
type SiteManifest = Required<
  Pick<Manifest, 'dependencies' | 'devDependencies' | 'scripts'>
>

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, 'utf8')) as T

/** A site written from the template, as the command line writes one. */
const standalone = (
  modules: ModuleName[] = [],
  { own, stays = false }: { own?: string[]; stays?: boolean } = {},
) => {
  const target = mkdtempSync(join(tmpdir(), 'pravaha-standalone-'))
  targets.push(target)
  const written = scaffold({
    plan: {
      modules,
      own,
      site: {
        currency: 'USD',
        defaultLocale: 'en',
        locales: ['en', 'es'],
        name: 'standalone',
        timezone: 'America/Chicago',
      },
      stays,
      workspace: false,
    },
    reference: join(TEMPLATE, 'apps/starter'),
    target,
  })
  const read = (path: string) => readFileSync(join(target, path), 'utf8')
  return {
    manifest: readJson<SiteManifest>(join(target, 'package.json')),
    read,
    target,
    written,
  }
}

const EVERY = MODULE_NAMES.filter((name) => !MODULES[name].base)

describe('a site outside a workspace', () => {
  it('names no workspace range, catalog entry or unpublished package', () => {
    for (const modules of [[], EVERY]) {
      const { read, written } = standalone(modules, { stays: true })
      for (const path of written) {
        const text = read(path)
        expect(text, path).not.toContain('workspace:')
        expect(text, path).not.toContain('catalog:')
        // Named in quotes: a range, an import or an `extends`.
        expect(text, path).not.toMatch(
          /['"]@pravahaone\/(oxlint|typescript)-config/,
        )
      }
    }
  })

  it('reaches nothing outside its own folder', () => {
    const { read, target, written } = standalone(EVERY, { stays: true })
    for (const path of written) {
      for (const [, up] of read(path).matchAll(
        /['"`]((?:\.\.\/)+[^'"`\s]*)/g,
      )) {
        const reached = resolve(dirname(join(target, path)), up!)
        expect(
          reached === target || reached.startsWith(target + sep),
          `${path} names ${up}`,
        ).toBe(true)
      }
    }
  })

  it("names every package of the workspace at the scaffold's own version, and a plugin at the reference app's version", () => {
    const own = readManifest('packages/create')
    const reference = readManifest('apps/starter')
    const { manifest } = standalone(EVERY)
    const ours = Object.entries(manifest.dependencies).filter(([name]) =>
      name.startsWith('@pravahaone/'),
    )
    expect(ours.map(([name]) => name)).toEqual(
      expect.arrayContaining([
        '@pravahaone/core',
        '@pravahaone/next',
        '@pravahaone/payload-fields',
        '@pravahaone/payload-store',
        '@pravahaone/theme',
        '@pravahaone/ui',
      ]),
    )
    for (const [name, range] of ours) {
      if (isPlugin(name)) {
        // Released from its own repository: a site names the exact version
        // the reference app is tested with, which a registry reads.
        expect(range, name).toBe(reference.dependencies?.[name])
        expect(range, name).toMatch(/^\d+\.\d+\.\d+$/)
        continue
      }
      expect(range, name).toBe(own.version)
      // One version for all: a site made by a version names that version.
      expect(readManifest(folderOf(name)).version, name).toBe(own.version)
    }
    expect(Object.keys(manifest.devDependencies).join(' ')).not.toContain(
      '@pravahaone/',
    )
  })

  it('lints by the workspace’s rules, written out, with the plugins it names', () => {
    const { manifest, read, written } = standalone()
    expect(manifest.scripts.lint).toBe('oxlint')
    for (const name of ['oxlint', 'oxlint-tsgolint', LINT_PLUGIN]) {
      expect(manifest.devDependencies, name).toHaveProperty([name])
    }
    const config = read('oxlint.config.ts')
    expect(config).toContain(`"specifier": "${LINT_PLUGIN}"`)
    expect(config).toContain(`"specifier": "./${LINT_SYNTAX}"`)
    expect(written).toContain(LINT_SYNTAX)
    // The class rules read the stylesheet the site has.
    expect(config).toContain(`'${STYLESHEET}'`)
    expect(written).toContain(STYLESHEET)
  })

  it('names each installed package of the platform for Tailwind, where its files are', () => {
    for (const modules of [[], ['store']] as ModuleName[][]) {
      const { manifest, read, target } = standalone(modules)
      const globals = read(STYLESHEET)
      expect(
        globals.startsWith("@import '@pravahaone/ui/globals.css';\n"),
      ).toBe(true)
      const sources = [...globals.matchAll(/^@source '(.+)';$/gm)].map(
        ([, source]) => source!,
      )
      // Every one but the kit, whose stylesheet scans the kit itself.
      const installed = Object.keys(manifest.dependencies).filter(
        (name) => name.startsWith('@pravahaone/') && name !== '@pravahaone/ui',
      )
      expect(sources.length).toBe(installed.length)
      expect(
        readFileSync(join(ROOT, 'packages/ui/src/styles/globals.css'), 'utf8'),
      ).toContain("@source '../**/*.{ts,tsx}';")
      for (const name of installed) {
        const { files } = readManifest(folderOf(name))
        const source = sources.find((each) =>
          each.startsWith(`../../../node_modules/${name}/`),
        )
        expect(source, name).toBeDefined()
        expect(files, name).toContain(source!.split('/').at(-1))
        expect(
          resolve(target, dirname(STYLESHEET), source!).startsWith(
            join(target, 'node_modules', name),
          ),
          name,
        ).toBe(true)
      }
    }
  })

  it('imports that stylesheet from both layouts, in place of the kit’s', () => {
    const { read } = standalone()
    const frontend = read('src/app/(frontend)/[locale]/layout.tsx')
    const auth = read('src/app/(auth)/[locale]/layout.tsx')
    expect(frontend).toContain("import '../globals.css'\n")
    expect(auth).toContain("import '../../(frontend)/globals.css'\n")
    for (const layout of [frontend, auth]) {
      expect(layout).not.toContain('@pravahaone/ui/globals.css')
    }
  })

  it('holds its own install settings and its patch', () => {
    const { read, target } = standalone()
    const settings = read('pnpm-workspace.yaml')
    expect(settings).toContain("  - '@pravahaone/*'\n")
    const [, patch] = /:\s+(patches\/\S+)$/m.exec(settings) ?? []
    expect(patch).toBeDefined()
    expect(existsSync(join(target, patch!))).toBe(true)
  })

  it('permits a package only where the site installs it', () => {
    // pnpm warns of a permission that matches no dependency.
    const entry = /^ {2}protobufjs:\n {4}build: false/m
    expect(standalone().read('pnpm-workspace.yaml')).not.toMatch(entry)
    expect(standalone(['translate']).read('pnpm-workspace.yaml')).toMatch(entry)
    expect(readTemplate(TEMPLATE).workspaceFile).toMatch(entry)
  })

  it('pins the Node range and the pnpm release itself, as the root does', () => {
    const root = readManifest('.')
    const site = JSON.parse(standalone().read('package.json')) as Manifest
    expect(site.engines).toEqual({ node: root.engines?.node })
    expect(site.packageManager).toBe(root.packageManager)
    // Inside a workspace the root's manifest pins both for every app.
    const inside = mkdtempSync(join(tmpdir(), 'pravaha-inside-'))
    targets.push(inside)
    scaffold({
      plan: {
        modules: [],
        site: {
          currency: 'USD',
          defaultLocale: 'en',
          locales: ['en', 'es'],
          name: 'standalone',
          timezone: 'America/Chicago',
        },
        stays: false,
        workspace: true,
      },
      reference: join(ROOT, 'apps/starter'),
      target: inside,
    })
    const app = JSON.parse(
      readFileSync(join(inside, 'package.json'), 'utf8'),
    ) as Manifest
    expect(app.engines).toBeUndefined()
    expect(app.packageManager).toBeUndefined()
  })

  it('holds its compiler options itself and is its own Turbopack root', () => {
    const { read } = standalone()
    const tsconfig = readJson<{
      compilerOptions: Record<string, unknown>
      extends?: string
      include: string[]
    }>(join(standalone().target, 'tsconfig.json'))
    expect(tsconfig.extends).toBeUndefined()
    expect(tsconfig.compilerOptions).toMatchObject({
      jsx: 'react-jsx',
      paths: {
        '@/*': ['./src/*'],
        '@payload-config': ['./src/payload.config.ts'],
      },
      strict: true,
    })
    expect(tsconfig.include).toContain('src/**/*.tsx')
    expect(read('next.config.ts')).not.toContain('turbopack')
  })

  it('differs from the same site inside a workspace only in the files named here', () => {
    const plan = {
      modules: ['store'] as ModuleName[],
      site: {
        currency: 'USD',
        defaultLocale: 'en',
        locales: ['en', 'es'],
        name: 'standalone',
        timezone: 'America/Chicago',
      },
      stays: true,
    }
    const inside = mkdtempSync(join(tmpdir(), 'pravaha-inside-'))
    const outside = mkdtempSync(join(tmpdir(), 'pravaha-outside-'))
    targets.push(inside, outside)
    const a = scaffold({
      plan: { ...plan, workspace: true },
      reference: join(ROOT, 'apps/starter'),
      target: inside,
    })
    const b = scaffold({
      plan: { ...plan, workspace: false },
      reference: join(TEMPLATE, 'apps/starter'),
      target: outside,
    })
    const same = (path: string) =>
      readFileSync(join(inside, path)).equals(readFileSync(join(outside, path)))
    // The Terraform names the repository's modules; the workspace's access
    // check reads the routes' file.
    expect(
      a.filter((path) => !b.includes(path) && !path.startsWith('infra/')),
    ).toEqual(['access-routes.json'])
    expect(b.filter((path) => !a.includes(path))).toEqual([
      LINT_SYNTAX,
      'patches/@jhb.software__payload-alt-text-plugin@0.14.0.patch',
      'pnpm-workspace.yaml',
      STYLESHEET,
    ])
    // The secrets are drawn anew each time; every other file is compared.
    expect(
      a.filter(
        (path) => b.includes(path) && path !== '.env.local' && !same(path),
      ),
    ).toEqual([
      'next.config.ts',
      'oxlint.config.ts',
      'package.json',
      'src/app/(auth)/[locale]/layout.tsx',
      'src/app/(frontend)/[locale]/layout.tsx',
      'tsconfig.json',
    ])
  })

  it('copies an owned renderer from the template, with its libraries', () => {
    const [renderer] = readRenderers(ROOT)
    const { manifest, read, written } = standalone([], {
      own: [renderer!.name],
    })
    for (const file of renderer!.files) {
      expect(written).toContain(join('src', file.target))
    }
    expect(read('src/renderers.ts')).toContain(
      renderer!.files[0]!.target.replace(/\.tsx?$/, ''),
    )
    for (const name of renderer!.dependencies ?? []) {
      expect(manifest.dependencies, name).toHaveProperty([name])
    }
  })
})

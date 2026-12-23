import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { writeTemplate } from '../scripts/template'
import {
  LINT_PLUGIN,
  LINT_SYNTAX,
  listFiles,
  readTemplate,
  STYLESHEET,
} from '../src/template'
import { ROOT } from './reach'
import { isPlugin, readManifest } from './workspace'

const TEMPLATE = mkdtempSync(join(tmpdir(), 'pravaha-template-'))

beforeAll(() => writeTemplate(ROOT, TEMPLATE))
afterAll(() => rmSync(TEMPLATE, { force: true, recursive: true }))

describe('the template the package carries', () => {
  it("holds the reference app's files a site takes, and none only a workspace can use", () => {
    const files = listFiles(join(TEMPLATE, 'apps/starter'))
    expect(files).toEqual(
      expect.arrayContaining([
        '.env.example',
        'access-check.json',
        'access-routes.json',
        'postcss.config.ts',
        'src/app/(frontend)/[locale]/[...slug]/page.tsx',
        'src/proxy.ts',
      ]),
    )
    // No manifest: a folder with one would read as a workspace's app.
    expect(files).not.toContain('package.json')
    expect(files).not.toContain('oxlint.config.ts')
    expect(files.filter((path) => /^(infra|test)\//.test(path))).toEqual([])
  })

  it('writes every range out, and leaves a workspace package to the scaffold', () => {
    const { specifiers } = readTemplate(TEMPLATE)
    const reference = readManifest('apps/starter')
    expect(specifiers.next).toMatch(/^\d/)
    expect(specifiers['@payloadcms/next']).toMatch(/^\d/)
    // The binding's, for a renderer a site owns.
    expect(specifiers['lucide-react']).toBeDefined()
    for (const [name, specifier] of Object.entries(specifiers)) {
      expect(specifier, name).not.toContain('catalog:')
      if (isPlugin(name)) {
        // The registry's: the exact version the reference app names.
        expect(specifier, name).toMatch(/^\d+\.\d+\.\d+$/)
        expect(specifier, name).toBe(reference.dependencies?.[name])
      } else if (name.startsWith('@pravahaone/')) {
        expect(specifier, name).toBe('workspace:*')
      } else expect(specifier, name).not.toContain('workspace:')
    }
  })

  it('holds the lint config written out, with no path of the workspace', () => {
    const { lintConfig, specifiers } = readTemplate(TEMPLATE)
    expect(lintConfig).not.toContain(ROOT)
    expect(lintConfig).not.toMatch(/['"]@pravahaone\/oxlint-config/)
    expect(lintConfig).toContain(`"specifier": "${LINT_PLUGIN}"`)
    expect(lintConfig).toContain(`"specifier": "./${LINT_SYNTAX}"`)
    expect(lintConfig).toContain(
      `"entryPoint": join(import.meta.dirname, '${STYLESHEET}')`,
    )
    // The reference app's own rules are in it, not the shared ones alone.
    expect(lintConfig).toContain('dynamicParams')
    expect(lintConfig).toContain('"src/migrations/"')
    expect(specifiers[LINT_PLUGIN]).toMatch(/^\d/)
    expect(readFileSync(join(TEMPLATE, LINT_SYNTAX), 'utf8')).toBe(
      readFileSync(
        join(ROOT, 'tools/oxlint-config/restricted-syntax.mjs'),
        'utf8',
      ),
    )
  })

  it("holds the root's install settings, with the platform's packages let through the release-age wait", () => {
    const { patches, workspaceFile } = readTemplate(TEMPLATE)
    expect(workspaceFile).not.toContain('catalog:')
    // The last entry, under a comment that says why.
    expect(workspaceFile).toMatch(
      /^minimumReleaseAgeExclude:\n(?: {2}- .+\n)+(?: {2}# .+\n)+ {2}- '@pravahaone\/\*'$/m,
    )
    for (const setting of [
      'permissions',
      'minimumReleaseAge',
      'patchedDependencies',
      'overrides',
      'autoDedupe',
      'trustPolicy',
    ]) {
      expect(workspaceFile, setting).toMatch(new RegExp(`^${setting}:`, 'm'))
    }
    // A site has no packages of its own to list, and no catalog.
    expect(workspaceFile).not.toMatch(/^(packages|catalogs?):/m)
    expect(patches.length).toBeGreaterThan(0)
    for (const path of patches) {
      expect(workspaceFile).toContain(path)
      expect(readFileSync(join(TEMPLATE, path), 'utf8')).toBe(
        readFileSync(join(ROOT, path), 'utf8'),
      )
    }
  })

  it('holds the Node range and the pnpm release the root pins', () => {
    const root = readManifest('.')
    expect(root.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/)
    expect(readTemplate(TEMPLATE).tools).toEqual({
      node: root.engines?.node,
      packageManager: root.packageManager,
    })
  })

  it('holds the compiler options a Next app takes from the workspace', () => {
    const { compilerOptions } = readTemplate(TEMPLATE)
    expect(compilerOptions).toMatchObject({
      jsx: 'react-jsx',
      moduleResolution: 'bundler',
      strict: true,
    })
    expect(compilerOptions.lib).toContain('DOM')
  })

  it('carries the palette generator as plain JavaScript', () => {
    // Node strips no types from a file under `node_modules`.
    const files = listFiles(join(TEMPLATE, 'packages/theme'))
    expect(files).toContain('scripts/generate-palette.mjs')
    expect(files.filter((path) => path.endsWith('.ts'))).toEqual([])
    for (const path of files) {
      const source = readFileSync(
        join(TEMPLATE, 'packages/theme', path),
        'utf8',
      )
      for (const [, specifier] of source.matchAll(/from '(\.[^']+)'/g)) {
        expect(
          existsSync(join(TEMPLATE, 'packages/theme', path, '..', specifier!)),
          `${path} imports ${specifier}`,
        ).toBe(true)
      }
    }
  })

  it('holds every renderer a site may own, with its source', () => {
    const { items } = JSON.parse(
      readFileSync(join(TEMPLATE, 'registry.json'), 'utf8'),
    ) as { items: { files: { path: string }[]; name: string }[] }
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      for (const file of item.files) {
        expect(existsSync(join(TEMPLATE, file.path)), file.path).toBe(true)
      }
    }
  })
})

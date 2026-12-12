import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 6.0's compiler API, which 7.1 does not export as `typescript`;
// move to 7.1's `typescript/ast` once that API is final.
import ts from 'typescript-6'

/** The workspace's root, two levels above this package. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** The platform's npm scope, which a module's package name starts with. */
export const SCOPE = '@pravahaone/'

/** What every app may reach: the platform's packages and the shared tooling. */
export const PLATFORM: readonly string[] = [
  'core',
  'oxlint-config',
  'theme',
  'typescript-config',
  'ui',
]

const NEXT = join(ROOT, 'packages/next')
const EXPORTS = (
  JSON.parse(readFileSync(join(NEXT, 'package.json'), 'utf8')) as {
    exports: Record<string, string>
  }
).exports

const SOURCE_EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']

const asFile = (base: string): string | undefined =>
  SOURCE_EXTENSIONS.map((extension) => base + extension).find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  )

/** The binding's source file an import of `@pravahaone/next/<sub>` names. */
const bindingEntry = (specifier: string): string | undefined => {
  const sub = `.${specifier.slice('@pravahaone/next'.length)}`
  const exact = EXPORTS[sub]
  if (exact) return join(NEXT, exact)
  for (const [key, target] of Object.entries(EXPORTS)) {
    if (!key.endsWith('*')) continue
    const prefix = key.slice(0, -1)
    if (sub.startsWith(prefix)) {
      return asFile(join(NEXT, target.replace('*', sub.slice(prefix.length))))
    }
  }
  return undefined
}

const PACKAGE = /^@pravahaone\/([a-z-]+)/

/**
 * Every `@pravahaone/*` package a file reaches through the binding: the ones
 * it imports, and the ones each binding file it reaches imports, followed
 * through `@pravahaone/next/<entry>` and the binding's relative imports. An
 * app-local import (`@/…`) is the app's own and is not followed.
 */
export const packagesReached = (file: string): Set<string> => {
  const reached = new Set<string>()
  const seen = new Set<string>()
  const visit = (path: string) => {
    if (seen.has(path)) return
    seen.add(path)
    const { importedFiles } = ts.preProcessFile(
      readFileSync(path, 'utf8'),
      true,
      true,
    )
    for (const { fileName: specifier } of importedFiles) {
      if (specifier.startsWith('@pravahaone/next')) {
        const entry = bindingEntry(specifier)
        if (!entry) throw new Error(`${path}: no binding entry ${specifier}`)
        visit(entry)
      } else if (specifier.startsWith('@pravahaone/')) {
        reached.add(PACKAGE.exec(specifier)![1]!)
      } else if (specifier.startsWith('.') && path.startsWith(NEXT)) {
        const target = asFile(
          resolve(dirname(path), specifier.replace(/\.js$/, '')),
        )
        if (target) visit(target)
      }
    }
  }
  visit(file)
  return reached
}

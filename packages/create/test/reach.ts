import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  isArrayLiteralExpression,
  isCallExpression,
  isIdentifier,
  isNewExpression,
  isPropertyAccessExpression,
  isStringLiteralLikeNode,
  type Node,
  ScriptKind,
} from 'typescript/ast'
import { API } from 'typescript/sync'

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

/** TypeScript's parser, in its own process: started at the first file read. */
let api: API | undefined

/**
 * The name a call or a `new` calls by: `require` for `require(…)`, and for
 * `loader.require(…)` as well.
 */
const calledName = (node: Node): string | undefined => {
  if (!isCallExpression(node) && !isNewExpression(node)) return undefined
  const callee = node.expression
  if (isIdentifier(callee)) return callee.text
  return isPropertyAccessExpression(callee) && isIdentifier(callee.name)
    ? callee.name.text
    : undefined
}

/**
 * Every module a file names: in an `import` or an `export … from`, a type
 * import among them, in `import()`, and in a `declare module` that adds to
 * a module. Also the first argument of a call named `require`, and every
 * string in the dependency list of a call named `define`, on whatever
 * object the call is made: TypeScript 6.0's scan of the text, which this
 * replaces, counted each of these.
 */
export const specifiersOf = (path: string): string[] => {
  api ??= new API()
  const kept = api.createSourceFile(path, readFileSync(path, 'utf8'), {
    scriptKind: path.endsWith('x') ? ScriptKind.TSX : ScriptKind.TS,
  })
  const { sourceFile } = kept
  kept.dispose()
  const named: Node[] = [
    ...sourceFile.imports,
    ...sourceFile.moduleAugmentations,
  ]
  const strings = (node: Node) => {
    if (isStringLiteralLikeNode(node)) named.push(node)
    node.forEachChild(strings)
  }
  const visit = (node: Node) => {
    const name = calledName(node)
    const [first, second] =
      isCallExpression(node) || isNewExpression(node)
        ? (node.arguments ?? [])
        : []
    if (name === 'require' && first) named.push(first)
    if (name === 'define' && first) {
      // `define([…], factory)`, or `define('name', […], factory)`.
      const list = isStringLiteralLikeNode(first) ? second : first
      if (list && isArrayLiteralExpression(list)) strings(list)
    }
    node.forEachChild(visit)
  }
  visit(sourceFile)
  return [
    ...new Set(named.filter(isStringLiteralLikeNode).map((node) => node.text)),
  ]
}

/**
 * What each file names, kept for the process: the starts share most of the
 * binding's files, and each read is a round trip to the parser.
 */
const named = new Map<string, string[]>()
const namedIn = (path: string): string[] => {
  let found = named.get(path)
  if (!found) named.set(path, (found = specifiersOf(path)))
  return found
}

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
    for (const specifier of namedIn(path)) {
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

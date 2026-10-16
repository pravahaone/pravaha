/**
 * Guard against Tailwind classes that compile to nothing.
 *
 * A class can be syntactically valid, look exactly like the working classes
 * beside it, and emit no CSS: a custom theme key that was renamed, a token
 * namespace Tailwind does not have, a utility dropped by a regeneration. No
 * type checker, linter or formatter can see it. The only authority on "is this
 * a utility" is the compiler, so this runs the expected classes through
 * `tailwindcss`'s `compile()` against the real stylesheet and asserts each one
 * produced a rule.
 *
 * It is a regression guard over a hand-maintained list, not a sweep: it does
 * not use the native Oxide scanner (so it runs on any platform) and it cannot
 * find an arbitrary typo in a component. Add a class when adding a custom
 * utility; remove it in the commit that removes the last consumer.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import url from 'node:url'
import { compile } from 'tailwindcss'

const require = createRequire(import.meta.url)

/** Match an `exports` key or pattern (`./css/*`) against a subpath. */
const resolveExport = (exportsMap, subpath) => {
  if (!exportsMap || typeof exportsMap !== 'object') return undefined
  if (subpath in exportsMap) return exportsMap[subpath]

  for (const [key, value] of Object.entries(exportsMap)) {
    const star = key.indexOf('*')
    if (star === -1) continue
    const prefix = key.slice(0, star)
    const suffix = key.slice(star + 1)
    if (
      subpath.startsWith(prefix) &&
      subpath.endsWith(suffix) &&
      subpath.length >= key.length - 1
    ) {
      const captured = subpath.slice(
        prefix.length,
        subpath.length - suffix.length,
      )
      const target =
        typeof value === 'object' && value !== null
          ? (value.style ?? value.default)
          : value
      return typeof target === 'string'
        ? target.replace('*', captured)
        : undefined
    }
  }

  return undefined
}

/**
 * Returns a resolver for stylesheet imports that reads each package's
 * `package.json` itself. CSS-only packages publish their sheet
 * under a `"style"` export condition that Node's resolver does not know, so
 * `import.meta.resolve` throws on a file that plainly exists; bundlers read
 * `package.json` directly, and so does this.
 */
const makeSheetResolver = (root) => (id, base) => {
  if (id.startsWith('.')) return path.resolve(base, id)

  if (id === 'tailwindcss') {
    return url.fileURLToPath(import.meta.resolve('tailwindcss/index.css'))
  }

  const segments = id.split('/')
  const pkgName = id.startsWith('@')
    ? segments.slice(0, 2).join('/')
    : segments[0]
  const subpath = id.slice(pkgName.length) || '.'
  const pkgDir = path.join(root, 'node_modules', ...pkgName.split('/'))
  const pkgPath = path.join(pkgDir, 'package.json')

  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
    const key = subpath === '.' ? '.' : `.${subpath}`
    const entry = resolveExport(pkg.exports, key)
    const named =
      (typeof entry === 'object' && entry !== null
        ? (entry.style ?? entry.default)
        : entry) ?? pkg.style

    if (typeof named === 'string') {
      const resolved = path.join(pkgDir, named)
      if (existsSync(resolved)) return resolved
    }
  }

  const direct = path.join(root, 'node_modules', ...segments)
  for (const candidate of [
    `${direct}.css`,
    direct,
    path.join(direct, 'dist/index.css'),
    path.join(direct, 'index.css'),
  ]) {
    if (candidate.endsWith('.css') && existsSync(candidate)) return candidate
  }

  throw new Error(`check-classes: cannot resolve stylesheet import "${id}"`)
}

/**
 * Returns the selector Tailwind emits for a class. A leading digit is
 * escaped as a hex code point plus a space (`3xl:flex` → `.\33 xl\:flex`).
 */
const selectorFor = (candidate) => {
  const escaped = candidate.replace(/[:.[\]/(),%#!]/g, (ch) => `\\${ch}`)
  return /^\d/.test(escaped) ? `\\3${escaped[0]} ${escaped.slice(1)}` : escaped
}

/** Returns the `@theme` keys and `@utility` names a stylesheet declares. */
const declarationsOf = (css) => {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const names = [...source.matchAll(/@utility\s+([\w*-]+)/g)].map((m) => m[1])
  for (const block of source.matchAll(/@theme(?:\s+inline)?\s*\{([^}]*)\}/g)) {
    for (const key of block[1].matchAll(/^\s*(--[\w-]+)\s*:/gm)) {
      names.push(key[1])
    }
  }
  return names
}

/**
 * Returns the declarations in the workspace's own stylesheets (the entry and
 * every sheet it imports from outside `node_modules`) that are neither in
 * `baseline` nor in a `dialect` entry (`unlisted`), and the dialect's names
 * that no sheet declares (`stale`).
 */
const checkDialect = (sheets, dialect, baseline) => {
  const declared = new Set(
    sheets
      .filter(
        ({ path: file }) => !file.split(path.sep).includes('node_modules'),
      )
      .flatMap(({ content }) => declarationsOf(content)),
  )
  const listed = new Set(dialect.flatMap((entry) => entry.declares))
  return {
    stale: [...listed].filter((name) => !declared.has(name)),
    unlisted: [...declared].filter(
      (name) => !listed.has(name) && !baseline.has(name),
    ),
  }
}

/**
 * Compiles `expected` (groups of class names) against the stylesheet at
 * `entry` and returns the ones that generate no CSS.
 *
 * With `dialect`, every name the workspace's stylesheets declare beyond
 * `baseline` must be listed there, and each listed name still declared.
 *
 * @param {{ entry: string, expected: Record<string, string[]>, cwd?: string, dialect?: { declares: string[], classes: string[], file: string }[], baseline?: Set<string> }} options
 */
const checkClasses = async ({
  baseline = new Set(),
  cwd = process.cwd(),
  dialect,
  entry,
  expected,
}) => {
  const root = cwd
  const resolveSheet = makeSheetResolver(root)
  const groups = {
    ...expected,
    ...Object.fromEntries(
      (dialect ?? []).map((item) => [
        `dialect: ${item.declares[0]} (${item.file})`,
        item.classes,
      ]),
    ),
  }
  const candidates = Object.values(groups).flat()
  const entryCss = await readFile(entry, 'utf8')
  const sheets = [{ content: entryCss, path: realpathSync(entry) }]

  const compiler = await compile(entryCss, {
    base: path.dirname(path.resolve(entry)),
    loadStylesheet: async (id, base) => {
      const resolved = resolveSheet(id, base)
      const content = await readFile(resolved, 'utf8')
      sheets.push({ content, path: realpathSync(resolved) })
      return { base: path.dirname(resolved), content, path: resolved }
    },
    loadModule: async (id, base) => {
      const resolved = require.resolve(id, { paths: [base, root] })
      const mod = await import(url.pathToFileURL(resolved).href)
      return {
        base: path.dirname(resolved),
        module: mod.default ?? mod,
        path: resolved,
      }
    },
  })

  const css = compiler.build(candidates)
  const missing = []

  for (const [group, classes] of Object.entries(groups)) {
    for (const candidate of classes) {
      if (!css.includes(`.${selectorFor(candidate)}`))
        missing.push({ candidate, group })
    }
  }

  const { stale, unlisted } = dialect
    ? checkDialect(sheets, dialect, baseline)
    : { stale: [], unlisted: [] }
  return { candidates, missing, stale, unlisted }
}

/** Runs the check as a script: prints a report, exits non-zero on failure. */
export const runClassesCheck = async (options) => {
  const { candidates, missing, stale, unlisted } = await checkClasses(options)

  if (unlisted.length > 0 || stale.length > 0) {
    for (const name of unlisted) {
      console.error(
        `check-classes: ${name} is declared but is not in @pravahaone/theme's dialect; a name beyond shadcn's is a decision, listed there with what it is for`,
      )
    }
    for (const name of stale) {
      console.error(
        `check-classes: ${name} is in @pravahaone/theme's dialect but no stylesheet declares it`,
      )
    }
    process.exit(1)
  }

  if (missing.length === 0) {
    console.log(
      `check-classes: ${candidates.length} custom utilities all generate CSS`,
    )
    return
  }

  console.error(
    `\ncheck-classes: ${missing.length} of ${candidates.length} custom utilities generate NO CSS.\n`,
  )

  const byGroup = new Map()
  for (const { candidate, group } of missing) {
    byGroup.set(group, [...(byGroup.get(group) ?? []), candidate])
  }
  for (const [group, classes] of byGroup) {
    console.error(`  ${group}`)
    for (const candidate of classes) console.error(`    - ${candidate}`)
    console.error('')
  }

  console.error(
    'Either the token/utility declaration was removed or renamed, or the expected\n' +
      'list is stale. A class that generates no CSS is invisible to every other guard.\n',
  )
  process.exit(1)
}

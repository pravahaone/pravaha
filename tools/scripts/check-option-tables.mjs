// A plugin's docs page says what its options are: its table whose first
// column is `Option` names every key of what the plugin takes, and nothing
// that is not one. A plugin is installed as its build, so what it takes is
// read there: `dist/plugin.js` exports the function `definePlugin` returns,
// and `dist/plugin.d.ts` declares that function, whose one parameter is the
// options. A key the type requires has a row with a cell that begins
// "Required"; an optional key's row has none. The prose is the author's; the
// set of names and which are required is the type's. A row may name a key's
// part (`bank.profiles`, `overrides.*`), which counts for its key, and a key
// of a union of shapes is required only where every shape requires it. A
// plugin's README has the same table, which its own repository checks.
//
// Usage: node tools/scripts/check-option-tables.mjs   (exit 1 on findings)

import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 6.0's compiler API, which 7.1 does not export as `typescript`;
// move to 7.1's `typescript/ast` once that API is final.
import ts from 'typescript-6'

import { ownPackageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PAGES = join(ROOT, 'apps/docs/content/docs/modules')

/** A module's page: `<dir>.mdx`, or `<dir>/index.mdx` when it is a folder of pages. */
const getPage = (dir) =>
  [`${dir}.mdx`, `${dir}/index.mdx`].find((page) =>
    existsSync(join(PAGES, page)),
  )

/**
 * The plugins as they are installed: every `@pravahaone` package a package
 * here or the reference app depends on that is a build from the registry,
 * not a link to a folder of this workspace. Each is listed once, by name.
 */
const installedPlugins = () => {
  const found = new Map()
  for (const dir of [...ownPackageDirs(ROOT), join(ROOT, 'apps/starter')]) {
    const scope = join(dir, 'node_modules/@pravahaone')
    if (!existsSync(scope)) continue
    for (const name of readdirSync(scope).sort()) {
      const real = realpathSync(join(scope, name))
      if (real.includes(`${sep}node_modules${sep}`) && !found.has(name))
        found.set(name, real)
    }
  }
  return [...found.values()]
}

const findings = []

/**
 * Each plugin with a page: the declarations of its main file, and the name
 * of the function its `definePlugin` call returns.
 */
const plugins = installedPlugins().flatMap((path) => {
  const dir = basename(path).replace(/^payload-/, '')
  const page = getPage(dir)
  if (!page) return []
  const main = join(path, 'dist/plugin.js')
  const file = join(path, 'dist/plugin.d.ts')
  // A plugin with a page and no main file is a finding, not a skip.
  const plugin = existsSync(main)
    ? /export const (\w+) = definePlugin\(/.exec(
        readFileSync(main, 'utf8'),
      )?.[1]
    : undefined
  if (!plugin || !existsSync(file)) {
    findings.push(
      `apps/docs/content/docs/modules/${page}: ${basename(path)} exports no function of definePlugin with its declaration in dist/plugin.d.ts, so the table cannot be checked`,
    )
    return []
  }
  return [{ dir, file, page, plugin }]
})
// Without an installed plugin no table is read, which must not pass for all of them holding.
if (plugins.length === 0) {
  findings.push(
    'no installed plugin under packages/*/node_modules/@pravahaone has a page in apps/docs/content/docs/modules, so no options table is checked',
  )
}

const program = ts.createProgram(
  plugins.map(({ file }) => file),
  {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    resolveJsonModule: true,
    skipLibCheck: true,
    strict: true,
    target: ts.ScriptTarget.ES2022,
  },
)
const checker = program.getTypeChecker()

/** The type node of what the plugin's function takes: its one parameter's. */
const getOptions = (file, plugin) => {
  let options
  const visit = (node) => {
    if (
      !options &&
      ts.isVariableDeclaration(node) &&
      node.name.getText() === plugin &&
      node.type &&
      ts.isFunctionTypeNode(node.type)
    )
      options = node.type.parameters[0]?.type
    ts.forEachChild(node, visit)
  }
  visit(program.getSourceFile(file))
  if (!options) throw new Error(`${file}: ${plugin} declares no options`)
  return options
}

/** The type's keys, each with whether every shape of it requires the key. */
const getKeys = (argument) => {
  const type = checker.getNonNullableType(checker.getTypeFromTypeNode(argument))
  const shapes = type.isUnion() ? type.types : [type]
  const keys = new Map()
  for (const shape of shapes) {
    for (const key of checker.getPropertiesOfType(shape)) {
      const required = !(key.flags & ts.SymbolFlags.Optional)
      keys.set(key.name, (keys.get(key.name) ?? true) && required)
    }
  }
  for (const [key] of keys) {
    if (shapes.some((shape) => !shape.getProperty(key))) keys.set(key, false)
  }
  return keys
}

/** The options table's rows: each key it names, and whether it says "Required". */
const getRows = (page) => {
  const lines = readFileSync(page, 'utf8').split('\n')
  const start = lines.findIndex((line) => /^\|\s*Option\s*\|/.test(line))
  if (start < 0) return null
  const rows = new Map()
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break
    const [first = '', ...rest] = line.split(/(?<!\\)\|/).slice(1, -1)
    const named = /`([\w.<>*]+)`/.exec(first)?.[1]
    if (!named) continue
    const key = named.split('.')[0]
    const whole = named === key
    const says = rest.some((cell) => /^\s*(Required\b|required\s*$)/.test(cell))
    rows.set(key, {
      required: (rows.get(key)?.required ?? false) || (whole && says),
      whole: (rows.get(key)?.whole ?? false) || whole,
    })
  }
  return rows
}

for (const { file, page, plugin } of plugins) {
  const label = `apps/docs/content/docs/modules/${page}`
  const options = getOptions(file, plugin)
  // The type as the declaration names it: `TranslateOptions` of `TranslateOptions | undefined`.
  const name = /\w+/.exec(options.getText())?.[0]
  const keys = getKeys(options)
  const rows = getRows(join(ROOT, label))
  if (!rows) {
    findings.push(`${label}: no options table for ${name}`)
    continue
  }
  for (const [key, required] of keys) {
    const row = rows.get(key)
    if (!row) findings.push(`${label}: \`${key}\` of ${name} is not in it`)
    else if (row.whole && required && !row.required)
      findings.push(
        `${label}: \`${key}\` is required and its row does not say so`,
      )
    else if (row.whole && !required && row.required)
      findings.push(
        `${label}: \`${key}\` is optional and its row says it is required`,
      )
  }
  for (const key of rows.keys()) {
    if (!keys.has(key))
      findings.push(`${label}: \`${key}\` is no key of ${name}`)
  }
}

for (const finding of findings) console.error(finding)
console.log(
  `check-option-tables: ${plugins.length} pages' tables against the installed plugins (${plugins
    .map(({ dir }) => dir)
    .join(', ')}), ${findings.length} finding(s)`,
)
if (findings.length > 0) process.exit(1)

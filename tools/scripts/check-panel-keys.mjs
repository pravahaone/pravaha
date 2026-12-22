// Every panel string a plugin names by key exists in its namespace. Payload's
// `t()` shows a missing key as the key itself and logs it, so a mistyped key
// fails nothing at runtime; `tr()` and the typed `useTranslation` catch most
// of them at the type check, and this catches the rest: a key read through
// `t(… as never)`, a key a site-facing `Key | (string & {})` field holds,
// and any later path the types do not cover.
//
// A key is a string literal `<namespace>:<key>` for one of the plugins'
// namespaces, given to a translating call (`t`, `tr`, `createTranslatedLabel`, `translateLabel`, `translateWithValues`, `translateOnServer`,
// `x.t`) or held by a label-like property (`label`, `description`,
// `placeholder`, `singular`, `plural`, `title`). Role and capability ids
// share the `<namespace>:<name>` spelling and sit in neither place. Each is
// looked up in its package's `src/translations/languages/en.ts`, whose
// `enTranslations` names the namespace, and which every other language
// matches key for key (the type check holds that). A plugin is installed as
// its build, so its namespace is read from the
// `dist/translations/languages/en.js` it ships, which holds the same object.
//
// Usage: node tools/scripts/check-panel-keys.mjs   (exit 1 on findings)

import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
} from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 6.0's compiler API, which 7.1 does not export as `typescript`;
// move to 7.1's `typescript/ast` once that API is final.
import ts from 'typescript-6'

import { packageDirs, sourceFiles } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const GENERATED = [
  'packages/next/src/profile/better-auth-ui/',
  'packages/ui/src/components/ui/',
]
const CALLS = new Set([
  't',
  'tr',
  'createTranslatedLabel',
  'translateLabel',
  'translateOnServer',
  'translateWithValues',
])
const LABELS = new Set([
  'description',
  'label',
  'placeholder',
  'plural',
  'singular',
  'title',
])

const isFile = (file) => {
  try {
    return statSync(file).isFile()
  } catch {
    return false
  }
}

/**
 * The plugins as they are installed: every `@pravahaone` package a package
 * here or the reference app depends on that is a build from the registry,
 * not a link to a folder of this workspace. Each is listed once, by name.
 */
const installedPlugins = () => {
  const found = new Map()
  for (const dir of [...packageDirs(ROOT), join(ROOT, 'apps/starter')]) {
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

const own = packageDirs(ROOT)
  .map((dir) => join(dir, 'src/translations/languages/en.ts'))
  .filter(isFile)
const installed = installedPlugins()
  .map((dir) => join(dir, 'dist/translations/languages/en.js'))
  .filter(isFile)
const namespaces = [...own, ...installed]

/**
 * A package's namespace and its flat keys, read from its English file: the
 * one property of `enTranslations` (`payload-fields` for the fields).
 */
const getNamespace = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  let found
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(source) === 'enTranslations' &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      const [namespace] = node.initializer.properties
      if (namespace && ts.isPropertyAssignment(namespace)) {
        const strings = namespace.initializer
        found = [
          namespace.name.getText(source).replace(/['"]/g, ''),
          new Set(
            ts.isObjectLiteralExpression(strings)
              ? strings.properties.flatMap((property) =>
                  property.name
                    ? [property.name.getText(source).replace(/['"]/g, '')]
                    : [],
                )
              : [],
          ),
        ]
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!found) throw new Error(`${file}: no enTranslations namespace`)
  return found
}

const KEYS = Object.fromEntries(namespaces.map(getNamespace))
const KEY = new RegExp(`^(${Object.keys(KEYS).join('|')}):([A-Za-z0-9_.-]+)$`)

const sources = (dir) =>
  sourceFiles(dir, '**/*.{ts,tsx}', { skip: ['translations'] }).filter(
    (file) => !file.endsWith('.d.ts'),
  )

const files = [
  ...packageDirs(ROOT).flatMap((dir) => {
    const src = join(dir, 'src')
    try {
      return statSync(src).isDirectory() ? sources(src) : []
    } catch {
      return []
    }
  }),
  ...sources(join(ROOT, 'apps/starter/src')),
].filter(
  (file) =>
    !GENERATED.some((prefix) => relative(ROOT, file).startsWith(prefix)),
)

/** A literal with the casts and parentheses around it: `'x' as never` whole. */
const getWhole = (node) => {
  let whole = node
  while (
    ts.isAsExpression(whole.parent) ||
    ts.isSatisfiesExpression(whole.parent) ||
    ts.isParenthesizedExpression(whole.parent)
  )
    whole = whole.parent
  return whole
}

/** Whether a literal sits where a panel string is named. */
const isStringArgument = (literal) => {
  const node = getWhole(literal)
  const parent = node.parent
  if (ts.isCallExpression(parent) && parent.arguments[0] === node) {
    const callee = parent.expression
    const name = ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ''
    return CALLS.has(name)
  }
  if (ts.isPropertyAssignment(parent) && parent.initializer === node) {
    return LABELS.has(parent.name.getText().replace(/['"]/g, ''))
  }
  return false
}

const findings = []
// A move of the English files would otherwise leave this check reading nothing.
if (own.length === 0) {
  findings.push(
    'no namespace under packages/*/src/translations/languages/en.ts',
  )
}
// Without the plugins' namespaces a key of theirs named here is read as no key at all.
if (installed.length === 0) {
  findings.push(
    'no installed plugin ships dist/translations/languages/en.js under packages/*/node_modules/@pravahaone, so no key of a plugin is checked',
  )
}
// A plugin whose English file moved would lose its namespace without a word.
for (const dir of installedPlugins()) {
  if (
    existsSync(join(dir, 'dist/translations')) &&
    !isFile(join(dir, 'dist/translations/languages/en.js'))
  ) {
    findings.push(
      `${basename(dir)} ships dist/translations and no dist/translations/languages/en.js, so no key of it is checked`,
    )
  }
}
let checked = 0
const named = Object.fromEntries(Object.keys(KEYS).map((name) => [name, 0]))
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const match = node.text.match(KEY)
      if (match && isStringArgument(node)) {
        checked += 1
        named[match[1]] += 1
        if (!KEYS[match[1]].has(match[2])) {
          const { line } = source.getLineAndCharacterOfPosition(node.getStart())
          findings.push(
            `${relative(ROOT, file)}:${line + 1}: '${node.text}' is not a key of the ${match[1]} namespace`,
          )
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}

for (const finding of findings) console.log(`check-panel-keys: ${finding}`)
console.log(
  `check-panel-keys: ${checked} keys named in ${namespaces.length} namespaces (${Object.entries(
    named,
  )
    .map(([name, count]) => `${name} ${count}`)
    .join(', ')}), ${findings.length} finding(s)`,
)
process.exit(findings.length > 0 ? 1 : 0)

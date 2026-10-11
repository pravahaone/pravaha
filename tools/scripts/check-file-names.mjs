// Every file and directory a package or the app ships is kebab-case:
// lower-case words joined by hyphens, with dots only for extensions and
// generated-file marks (`colors.generated.ts`). Exported names stay
// Payload-shaped; file names do not follow them. A Next route segment
// (`[slug]`, `(frontend)`, `@modal`) names a URL, not a module, and what
// Payload generates keeps Payload's names.
//
// An `index.ts(x)` is a package's `exports` entry or does not exist: a
// module is named for what it holds. The one other is a
// plugin's panel strings in Payload's plugins' shape,
// `src/translations/index.ts` beside `src/translations/languages/`.
//
// `eslint-plugin-unicorn`'s `filename-case` was weighed as its replacement
// and does not cover it: the rule names only the files the linter lints, so the
// stylesheets, message catalogs and fixtures this reads go unchecked, and
// so does a directory that holds only those.
//
// Usage: node tools/scripts/check-file-names.mjs   (exit 1 on findings)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SUBTREES = ['src', 'test', 'dev', 'emails', 'messages', 'scripts']
const APP = 'apps/starter'
const APP_SUBTREES = ['src', 'test', 'scripts']
// A leading dot marks a tool's own file (`.gitignore`), which follows the tool.
const KEBAB = /^\.?[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)*$/
const ROUTE_SEGMENT = /^[([@]/
const INDEX = /^index\.tsx?$/
const TRANSLATIONS = /^packages\/[a-z0-9-]+\/src\/translations\/index\.ts$/
// Payload writes these, under its own names.
const GENERATED = [
  'apps/starter/src/app/(payload)/admin/importMap.js',
  'apps/starter/src/migrations',
]

/** The files a package's `exports` (and `publishConfig.exports`) name. */
const entriesOf = (dir) => {
  const file = join(dir, 'package.json')
  if (!existsSync(file)) return new Set()
  const pkg = JSON.parse(readFileSync(file, 'utf8'))
  const out = new Set()
  const collect = (value) => {
    if (typeof value === 'string') out.add(normalize(join(dir, value)))
    else if (value && typeof value === 'object')
      Object.values(value).forEach(collect)
  }
  collect(pkg.exports)
  collect(pkg.publishConfig?.exports)
  return out
}

const walk = (dir, entries, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules') continue
    const path = join(dir, entry)
    const rel = relative(ROOT, path)
    if (GENERATED.includes(rel)) continue
    const routeSegment = rel.includes('/src/app/') && ROUTE_SEGMENT.test(entry)
    if (!routeSegment && !KEBAB.test(entry))
      out.push(`${rel} is not kebab-case`)
    if (
      INDEX.test(entry) &&
      !entries.has(normalize(path)) &&
      !TRANSLATIONS.test(rel)
    )
      out.push(`${rel} is an index.ts that is no exports entry`)
    if (statSync(path).isDirectory()) walk(path, entries, out)
  }
  return out
}

const findings = [
  ...readdirSync(join(ROOT, 'packages')).flatMap((pkg) => {
    const dir = join(ROOT, 'packages', pkg)
    const entries = entriesOf(dir)
    return SUBTREES.map((sub) => join(dir, sub))
      .filter((sub) => existsSync(sub))
      .flatMap((sub) => walk(sub, entries))
  }),
  ...APP_SUBTREES.map((sub) => join(ROOT, APP, sub))
    .filter((sub) => existsSync(sub))
    .flatMap((sub) => walk(sub, new Set())),
]

for (const finding of findings) console.error(finding)
console.log(
  `check-file-names: ${findings.length} finding(s) under packages, ${APP}`,
)
if (findings.length) process.exit(1)

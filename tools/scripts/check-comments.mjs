// A comment states the rule the code follows, never its history, and a file is mostly code. This reads the comments of every
// source file a workspace holds (`packages/*`, `apps/*` and `tools/`, its
// sources, tests, scripts and configs) and the repository's own configs,
// and reports:
//
// - `history`: a comment that carries a warning sign, a backlog number
//   (`issue #` and digits), a section sign, an ISO date or a path into the
//   repository's `docs` folder. A comment states the rule; its history is
//   a record's to keep.
//   A section sign that follows an RFC's number cites the RFC and is not
//   counted.
// - `ratio`: a file of 50 lines or more whose comment lines are more than
//   30 % of its non-blank lines. A line counts as a comment when nothing but
//   comment is on it. An `options.ts` or `types.ts` is not counted: each of
//   its properties carries a doc comment. Nor is core's `config/define.ts`,
//   the schema the configuration reference is built from.
//
// Comments are read from TypeScript's own syntax tree, so a `//` inside a
// string or a template is not one, and a JSX `{/* … */}` is; a stylesheet's
// are its `/* … */` blocks. Strings are not comments: a date in seed data or
// an API version is not counted. What is not read: generated files
// (Payload's types and import map, migrations, Next's `next-env.d.ts`, the
// shadcn and better-auth-ui copies, anything named `*.generated.ts` or
// `types.fallback.ts`), build output, and what is not TypeScript,
// JavaScript or CSS (a README, an `.env.example`, a JSON file's `//`
// keys). A pointer to a file that is gone is not seen: a comment names
// what it may.
//
// Both are held at zero; there is no allowance.
//
// Usage: node tools/scripts/check-comments.mjs   (exit 1 on findings)

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const ROOTS = [
  ...packageDirs(ROOT),
  ...readdirSync(join(ROOT, 'apps')).map((name) => join(ROOT, 'apps', name)),
  join(ROOT, 'tools'),
].filter((dir) => existsSync(dir))

/** Build output, uploads, reports and what a tool writes. */
const SKIP_DIRS = new Set([
  '.next',
  '.turbo',
  'dist',
  'migrations',
  'node_modules',
  'playwright-report',
  'private-uploads',
  'public',
  'test-results',
])

const GENERATED = [
  /\/payload-types\.ts$/,
  /\/importMap\.js$/,
  /\/next-env\.d\.ts$/,
  /\.generated\.ts$/,
  /\/types\.fallback\.ts$/,
  /^packages\/ui\/src\/components\/ui\//,
  /^packages\/next\/src\/profile\/better-auth-ui\//,
]

const SOURCE = /\.(ts|tsx|mts|cts|mjs|js|css)$/

/** What rule 7 forbids in a comment. */
const HISTORY = [
  [/⚠/u, 'a warning sign'],
  [/\bissue #\d/i, 'an issue number'],
  [/(?<!\bRFC \d+ )§/, 'a section sign'],
  [/\b20\d{2}-\d{2}-\d{2}\b/, 'a date'],
  // The repository's own `docs`, not another folder's (`apps/docs/`,
  // `content/docs/`).
  [/(?<![\w/.@~-])docs\//, 'a docs path'],
]

const RATIO = 0.3
const RATIO_FLOOR = 50

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP_DIRS.has(entry.name)) return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return walk(path)
    return SOURCE.test(entry.name) ? [path] : []
  })

/** The `[start, end)` offsets of every comment in a TypeScript file. */
const tsComments = (path, text) => {
  const source = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const ranges = new Map()
  const collect = (pos) => {
    for (const range of [
      ...(ts.getLeadingCommentRanges(text, pos) ?? []),
      ...(ts.getTrailingCommentRanges(text, pos) ?? []),
    ])
      ranges.set(range.pos, range.end)
  }
  const visit = (node) => {
    collect(node.getFullStart())
    collect(node.getEnd())
    for (const child of node.getChildren(source)) visit(child)
  }
  visit(source)
  return [...ranges].sort(([a], [b]) => a - b)
}

/** The `[start, end)` offsets of every comment in a stylesheet. */
const cssComments = (text) =>
  [...text.matchAll(/\/\*[\s\S]*?\*\//g)].map((match) => [
    match.index,
    match.index + match[0].length,
  ])

const lineOf = (text, offset) => text.slice(0, offset).split('\n').length

const findings = []
/** The repository's own configs, beside the workspaces. */
const TOP = readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isFile() && SOURCE.test(entry.name))
  .map((entry) => join(ROOT, entry.name))

for (const path of [...TOP, ...ROOTS.flatMap(walk)]) {
  const file = relative(ROOT, path).split('\\').join('/')
  if (GENERATED.some((pattern) => pattern.test(file))) continue
  const text = readFileSync(path, 'utf8')
  const comments = path.endsWith('.css')
    ? cssComments(text)
    : tsComments(path, text)

  for (const [start, end] of comments) {
    const comment = text.slice(start, end)
    for (const [pattern, what] of HISTORY) {
      const match = comment.match(pattern)
      if (!match) continue
      findings.push(
        `${file}:${lineOf(text, start + match.index)}: history: ${what} in a comment ("${match[0]}"); state the rule and leave its history to the record`,
      )
    }
  }

  if (/(^|\/)(options|types)\.ts$/.test(file)) continue
  if (file === 'packages/core/src/config/define.ts') continue
  const lines = text.split('\n')
  if (lines.length - (text.endsWith('\n') ? 1 : 0) < RATIO_FLOOR) continue
  let stripped = text
  for (const [start, end] of [...comments].reverse())
    stripped =
      stripped.slice(0, start) +
      text.slice(start, end).replace(/[^\n]/g, ' ') +
      stripped.slice(end)
  const after = stripped.split('\n')
  const nonBlank = lines.filter((line) => line.trim()).length
  const commentLines = lines.filter(
    (line, index) => line.trim() && !after[index].trim(),
  ).length
  if (nonBlank && commentLines / nonBlank > RATIO) {
    findings.push(
      `${file}: ratio: ${Math.round((100 * commentLines) / nonBlank)} % of its non-blank lines are comment (at most ${RATIO * 100} %); keep each block to the rule it states`,
    )
  }
}

for (const finding of findings) console.error(`check-comments: ${finding}`)
console.log(`check-comments: ${findings.length} finding(s)`)
process.exit(findings.length ? 1 : 0)

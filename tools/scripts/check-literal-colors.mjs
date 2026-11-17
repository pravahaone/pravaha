// Every color a component draws is a token of the theme, so a palette, a
// dark mode and a site's identity reach it. This check reads every
// app's and package's source for the two spellings that bypass the theme,
// a class from Tailwind's own palette (`zinc-500`, `bg-white`,
// `from-black/75`) and a hex color in a string, with
// `checkLiteralColors` from `@pravahaone/theme/check/literal-colors`.
//
// What it does not read, and why:
// - the theme itself, where the colors are defined;
// - the generated shadcn primitives and better-auth-ui's locked copies,
//   regenerated, never edited;
// - email markup, since a mail client needs a literal color;
// - react-pdf documents, which have no stylesheet to take a token from;
// - files a generator writes;
// - pictures drawn on the server (a receipt's signature stamp, an image
//   measured for its luminance) and the web app manifest, which a browser
//   reads as a literal.
//
// A line that must keep a literal color says why with `// color: <reason>`
// and is not counted. Modules written before the check are listed with
// their count in `literal-colors-allowance.json`. A count only falls: a module over
// its allowance fails, a module not listed is allowed none, and a module
// under its allowance fails until the allowance is lowered to match.
// `--lower` rewrites the file with the counts that fell. Raising a count is
// a decision: the color belongs in a token.
//
// Usage: node tools/scripts/check-literal-colors.mjs [--lower]   (exit 1 on findings)

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkLiteralColors } from '../../packages/theme/src/check/literal-colors.mjs'
import { guardedWorkspaces } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ALLOWANCE_PATH = join(ROOT, 'tools/scripts/literal-colors-allowance.json')

const roots = guardedWorkspaces(ROOT, 'literal-colors').map((dir) =>
  join(relative(ROOT, dir), 'src'),
)

const EXCLUDE = [
  /^packages\/theme\/src\//,
  /^packages\/ui\/src\/components\/ui\//,
  /\/better-auth-ui\//,
  /\/src\/email\//,
  /^packages\/next\/src\/donation\/pdf\//,
  /\.generated\.ts$/,
  /^packages\/donation\/src\/server\/signature-stamp\.ts$/,
  /^packages\/core\/src\/media\/measure-luminance\.ts$/,
  /^apps\/[^/]+\/src\/app\/manifest\.ts$/,
]

const findings = checkLiteralColors({
  cwd: ROOT,
  exclude: EXCLUDE,
  root: roots,
})
const byFile = new Map()
for (const finding of findings) {
  byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding])
}

const allowance = existsSync(ALLOWANCE_PATH)
  ? JSON.parse(readFileSync(ALLOWANCE_PATH, 'utf8'))
  : {}

if (process.argv.includes('--lower')) {
  const lowered = Object.fromEntries(
    Object.entries(allowance)
      .map(([file, count]) => [
        file,
        Math.min(count, byFile.get(file)?.length ?? 0),
      ])
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => a.localeCompare(b)),
  )
  writeFileSync(ALLOWANCE_PATH, `${JSON.stringify(lowered, null, 2)}\n`)
  console.log('check-literal-colors: allowance lowered to the counts that fell')
  process.exit(0)
}

const problems = []
for (const [file, list] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
  const allowed = allowance[file] ?? 0
  if (list.length > allowed) {
    problems.push(
      `${file}: ${list.length} literal color(s), allowed ${allowed}; use a theme token (or say why with // color:)`,
      ...list.map((finding) => `    ${finding.line}: ${finding.found}`),
    )
  }
}
for (const [file, allowed] of Object.entries(allowance)) {
  const count = byFile.get(file)?.length ?? 0
  if (count < allowed) {
    problems.push(
      `${file}: ${count} literal color(s), allowed ${allowed}: lower the allowance (node tools/scripts/check-literal-colors.mjs --lower)`,
    )
  }
}

for (const problem of problems)
  console.error(`check-literal-colors: ${problem}`)
console.log(
  `check-literal-colors: ${problems.length ? 'findings above' : '0 finding(s)'}; ${findings.length} literal color(s) in ${byFile.size} module(s), each within its allowance`,
)
process.exit(problems.length ? 1 : 0)

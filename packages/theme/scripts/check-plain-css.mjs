/**
 * Refuses a Tailwind directive in the token contract, the identities and the
 * palettes, shipped or in the gallery, which any stylesheet must be able to
 * read without Tailwind; the utilities over them belong in
 * `tokens.tailwind.css`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const CSS = path.resolve(import.meta.dirname, '../src/css')
const GALLERY = path.resolve(import.meta.dirname, '../gallery')
const PLAIN_AT_RULES = new Set(['media', 'supports', 'layer', 'import'])
// Anchored on what may not come before rather than on `\b`, which needs a
// word character before the hyphens of `--spacing(` and `--alpha(`.
const TAILWIND_FUNCTIONS = /(?<![\w-])(?:theme|--alpha|--spacing)\(/

const files = [
  path.join(CSS, 'tokens.css'),
  ...[CSS, GALLERY].flatMap((root) =>
    ['identities', 'palettes'].flatMap((dir) =>
      readdirSync(path.join(root, dir))
        .filter((name) => name.endsWith('.css'))
        .map((name) => path.join(root, dir, name)),
    ),
  ),
]

const findings = files.flatMap((file) => {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const rel = path.relative(process.cwd(), file)
  return [
    ...[...css.matchAll(/@([\w-]+)/g)]
      .filter(([, rule]) => !PLAIN_AT_RULES.has(rule))
      .map(([, rule]) => `${rel}: @${rule} is Tailwind's, not CSS`),
    ...(TAILWIND_FUNCTIONS.test(css)
      ? [`${rel}: a Tailwind function where plain CSS is required`]
      : []),
  ]
})

if (findings.length > 0) {
  for (const finding of findings) console.error(`check-plain-css: ${finding}`)
  process.exit(1)
}
console.log(`check-plain-css: ${files.length} stylesheets are plain CSS`)

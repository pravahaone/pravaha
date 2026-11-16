#!/usr/bin/env node
/**
 * The sections gallery: every item of the section registry (`registry.json`
 * at the repository root) with what it draws, what it
 * needs and the command that copies it into a site, and the theme's
 * gallery of looks with the entry that declares each, written to
 * `content/docs/reference/sections.mdx`; and the registry built for the
 * shadcn CLI into `public/r`, so the site serves each item at `/r/<name>.json`.
 * Generated before every build and never hand-edited; both outputs are
 * ignored by git.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { escapeMdxText } from './lib/mdx-text.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(APP, '../..')
const OUT = path.join(APP, 'content/docs/reference/sections.mdx')

execFileSync(
  'node',
  [path.join(ROOT, 'tools/scripts/generate-registry.mjs'), '--build', path.join(APP, 'public/r')],
  { stdio: 'inherit' },
)

const registry = JSON.parse(readFileSync(path.join(ROOT, 'registry.json'), 'utf8'))

const PACKAGE_TITLES = {
  content: 'Content',
  donation: 'Donation',
  location: 'Location',
  payment: 'Payment',
  profile: 'Profile',
  publication: 'Publication',
  reservation: 'Reservation',
  store: 'Store',
  subscription: 'Subscription',
  ui: 'The UI kit’s composites',
  identity: 'Identities',
  palette: 'Palettes',
}
/** Sections first, then the kit's composites, then the looks. */
const rank = (pkg) => ['ui', 'identity', 'palette'].indexOf(pkg) + 1

/** What owning an item takes on: its files and lines, and better-auth-ui's share of them. */
const ownership = (item) => {
  const { betterAuthUi, files, lines } = item.meta
  const own = `${files} file${files === 1 ? '' : 's'} (${lines} lines), under \`${item.files[0].target.replace(/\/[^/]+$/, '')}/\``
  return betterAuthUi
    ? `${own}; ${betterAuthUi.files} of them (${betterAuthUi.lines} lines) better-auth-ui's copies, which follow its releases.`
    : `${own}.`
}
const getPackage = (name) => name.split('-')[0]
const isLook = (item) => item.type === 'registry:item'
/** A look: what it copies, and the entry `pravaha.config.ts` declares it with. */
const look = (item) => {
  const { declare, fonts = [] } = item.meta
  const key = item.categories[0] === 'identity' ? 'identities' : 'palettes'
  const faces = fonts.map(({ loader, variable }) => `\`${loader}\` as \`${variable}\``)
  return [
    ...(faces.length ? [`Its faces, loaded with \`next/font/google\`: ${faces.join(', ')}.`, ''] : []),
    `Copies \`${item.files[0].target}\`, which the app imports after \`@pravahaone/ui/globals.css\`, and is declared under \`theme.${key}\`:`,
    '',
    '```json',
    JSON.stringify(declare, null, 2),
    '```',
    '',
  ]
}

const groups = new Map()
for (const item of registry.items) {
  const pkg = getPackage(item.name)
  if (!groups.has(pkg)) groups.set(pkg, [])
  groups.get(pkg).push(item)
}

const lines = [
  '---',
  'title: Sections',
  'description: Every section, composite and look in the registry, with the command that copies it into a site.',
  '---',
  '',
  'A section is a look a site may own: it installs the module and takes',
  "the module's own sections by importing them, or copies one here — its file",
  'and every file it reaches inside the tier — and points its route at the',
  'copy. Owning is a per-section choice with a per-section maintenance cost',
  '.',
  'Each item names the',
  'modules it needs as dependencies and the shadcn primitives and composites',
  'it is built on as registry dependencies; the copy imports the module for',
  'everything that is not a look. Each item also says what owning it takes on:',
  "its files and lines, and the share that is better-auth-ui's copies, which",
  "follow that library's releases. The registry is `registry.json` at the",
  "repository root, derived from the packages whose every section is",
  'self-contained, and checked against them.',
  '',
  'The identities and palettes at the end are the looks Pravaha does not ship',
  ':',
  'each copies one stylesheet into the app, which imports it after',
  '`@pravahaone/ui/globals.css` and declares it in `pravaha.config.ts` with the',
  'entry shown, as the [theme](/docs/theme) guide describes. An identity',
  "names the faces it loads; until the app loads them it draws in their",
  'fallbacks.',
  '',
]
for (const [pkg, items] of [...groups].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))) {
  lines.push(`## ${PACKAGE_TITLES[pkg] ?? pkg}`, '')
  for (const item of items) {
    lines.push(`### ${escapeMdxText(item.title)}`, '')
    lines.push(escapeMdxText(item.description), '')
    if (isLook(item)) {
      lines.push(...look(item), `<InstallCommand item="${item.name}" />`, '')
      continue
    }
    const needs = [
      item.dependencies.length ? `Needs ${item.dependencies.map((d) => `\`${d}\``).join(', ')}.` : '',
      item.registryDependencies.length
        ? `Built on ${item.registryDependencies.map((d) => `\`${d}\``).join(', ')}.`
        : '',
      ownership(item),
    ].filter(Boolean)
    lines.push(needs.join(' '), '')
    lines.push(`<InstallCommand item="${item.name}" />`, '')
  }
}
writeFileSync(OUT, `${lines.join('\n')}\n`)
console.log(`generate-sections-gallery: ${registry.items.length} item(s) in ${groups.size} group(s)`)

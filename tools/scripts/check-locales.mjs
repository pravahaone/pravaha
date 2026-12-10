// Every package that ships strings ships them in one shape, for whatever
// languages it has: a message directory (any `messages/` holding JSON,
// nested ones such as `messages/email/` and `messages/sms/` included) has
// an `en.json`, and each other language beside it has the same keys, every
// message an ICU MessageFormat message that compiles with English's
// arguments, and is no copy of English. The admin panel's tables
// (`src/translations/languages/<language>.ts`), whose keys the type checker
// holds, use the same `{{name}}`s as English. The rules are core's
// `message-check.ts`, which `payload locales:check` runs on a site's own.
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { packageDirs } from './lib/guarded.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { messageDirFindings } = await import(
  path.join(root, 'packages/core/src/cli/message-check.ts')
)

const SKIP = new Set(['node_modules', '.next', 'dist'])

/** Every directory named `messages`, or beneath one, that holds JSON. */
const messageDirs = (dir, inside = false, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry) || entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (!statSync(full).isDirectory()) continue
    const isMessages = inside || entry === 'messages'
    if (isMessages && readdirSync(full).some((file) => file.endsWith('.json')))
      out.push(full)
    messageDirs(full, isMessages, out)
  }
  return out
}

const findings = []
// A site's own message files (the starter's) override a few strings and
// carry no English; `payload locales:check` holds them.
const dirs = packageDirs(root).flatMap((dir) => messageDirs(dir))
for (const dir of dirs) {
  for (const finding of messageDirFindings(dir)) {
    findings.push(`${path.relative(root, dir)}/${finding}`)
  }
}

/** Every leaf of an admin table, keyed by its path. */
const flatten = (value, prefix = '', out = {}) => {
  for (const [key, item] of Object.entries(value ?? {})) {
    const path = prefix ? `${prefix}.${key}` : key
    if (item && typeof item === 'object') flatten(item, path, out)
    else out[path] = item
  }
  return out
}

const placeholders = (value) =>
  [...String(value).matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(', ')
let tables = 0
for (const pkg of packageDirs(root)) {
  const dir = path.join(pkg, 'src/translations/languages')
  if (!existsSync(dir)) continue
  const relative = path.relative(root, dir)
  const languages = readdirSync(dir)
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.replace(/\.ts$/, ''))
  if (!languages.includes('en')) {
    findings.push(`${relative}/en.ts: missing`)
    continue
  }
  const byLanguage = {}
  for (const language of languages) {
    const table = await import(path.join(dir, `${language}.ts`))
    byLanguage[language] = table[`${language}Translations`]
    // A renamed table would otherwise compare as empty and pass.
    if (!byLanguage[language]) {
      findings.push(
        `${relative}/${language}.ts: no ${language}Translations export`,
      )
    }
  }
  tables += 1
  const en = flatten(byLanguage.en)
  for (const language of languages) {
    if (language === 'en') continue
    for (const [key, value] of Object.entries(flatten(byLanguage[language]))) {
      if (key in en && placeholders(value) !== placeholders(en[key])) {
        findings.push(
          `${relative} (${language}): ${key} has {{${placeholders(value)}}}, English {{${placeholders(en[key])}}}`,
        )
      }
    }
  }
}
// A move of the tables would otherwise leave this check reading nothing.
if (tables === 0) {
  findings.push('no admin tables under packages/*/src/translations/languages')
}

if (findings.length > 0) {
  for (const finding of findings) console.error(`check-locales: ${finding}`)
  console.error(
    `check-locales: ${findings.length} finding(s) across ${dirs.length} message dir(s)`,
  )
  process.exit(1)
}
console.log(
  `check-locales: ${dirs.length} message dir(s), ${tables} admin table(s), 0 findings`,
)

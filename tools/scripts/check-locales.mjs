// Every package that ships strings ships them for the platform's whole
// locale set, in one shape: each locale present, the same keys as English,
// every message an ICU MessageFormat message that compiles, the same
// arguments as the English message, and no locale that is a copy of
// English. A message directory is any `messages/` holding an `en.json`,
// including nested ones (`messages/email/`, `messages/sms/`). The panel's
// tables (`src/translations/languages/<language>.ts`), whose keys the type
// checker holds, use the same `{{name}}`s as English.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { packageDirs } from './lib/guarded.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(
  path.join(root, 'plugins/packages/messaging/package.json'),
)
const { IntlMessageFormat } = require('intl-messageformat')

/** The parser's element types, as `@formatjs/icu-messageformat-parser` numbers them. */
const TYPE = {
  argument: 1,
  number: 2,
  date: 3,
  time: 4,
  select: 5,
  plural: 6,
  tag: 8,
}

const parse = (message) => new IntlMessageFormat(message, 'en').getAst()

const { locales: LOCALES } = JSON.parse(
  readFileSync(path.join(root, 'packages/core/platform-locales.json'), 'utf8'),
)

const SKIP = new Set(['node_modules', '.next', 'dist'])

const messageDirs = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry) || entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (!statSync(full).isDirectory()) continue
    if (
      entry === 'messages' ||
      path.basename(path.dirname(full)) === 'messages'
    ) {
      if (readdirSync(full).includes('en.json')) out.push(full)
    }
    messageDirs(full, out)
  }
  return out
}

/** Every leaf, keyed by its path; arrays index like objects. */
const flatten = (value, prefix = '', out = {}) => {
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}[${index}]`, out))
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      flatten(item, prefix ? `${prefix}.${key}` : key, out)
    }
  } else {
    out[prefix] = value
  }
  return out
}

/** The argument names a message uses, plural and select branches included. */
const argumentsOf = (ast, out = new Set()) => {
  for (const element of ast) {
    if (
      element.type === TYPE.argument ||
      element.type === TYPE.number ||
      element.type === TYPE.date ||
      element.type === TYPE.time
    ) {
      out.add(element.value)
    } else if (element.type === TYPE.plural || element.type === TYPE.select) {
      out.add(element.value)
      for (const option of Object.values(element.options)) {
        argumentsOf(option.value, out)
      }
    } else if (element.type === TYPE.tag) {
      out.add(`<${element.value}>`)
      argumentsOf(element.children, out)
    }
  }
  return out
}

/**
 * A proper noun or a symbol reads the same in every language, and so does a
 * message that is only its arguments and punctuation (`{method}:`): an
 * argument's name is not text anyone reads.
 */
const sameEverywhere = (value) =>
  !/\p{L}/u.test(value.replace(/\{\s*\w+\s*\}/g, '')) ||
  /^[A-Z][A-Za-z]*$/.test(value)

const findings = []
const dirs = [
  ...packageDirs(root).flatMap((dir) => messageDirs(dir)),
  ...messageDirs(path.join(root, 'apps')),
]

for (const dir of dirs) {
  const relative = path.relative(root, dir)
  const en = flatten(
    JSON.parse(readFileSync(path.join(dir, 'en.json'), 'utf8')),
  )
  const enArguments = {}
  for (const [key, value] of Object.entries(en)) {
    try {
      enArguments[key] = argumentsOf(parse(value))
    } catch (error) {
      findings.push(
        `${relative}/en.json: ${key} does not compile: ${error.message}`,
      )
    }
  }
  const present = readdirSync(dir).filter((file) => file.endsWith('.json'))
  for (const file of present) {
    const locale = file.replace(/\.json$/, '')
    if (!LOCALES.includes(locale)) {
      findings.push(`${relative}/${file}: ${locale} is not a platform locale`)
    }
  }
  for (const locale of LOCALES) {
    if (locale === 'en') continue
    const file = path.join(dir, `${locale}.json`)
    let messages
    try {
      messages = flatten(JSON.parse(readFileSync(file, 'utf8')))
    } catch {
      findings.push(`${relative}/${locale}.json: missing`)
      continue
    }
    for (const key of Object.keys(en)) {
      if (!(key in messages))
        findings.push(`${relative}/${locale}.json: missing ${key}`)
    }
    for (const key of Object.keys(messages)) {
      if (!(key in en))
        findings.push(`${relative}/${locale}.json: ${key} is not in en.json`)
    }
    for (const [key, value] of Object.entries(messages)) {
      if (!(key in en)) continue
      if (typeof value !== 'string') {
        findings.push(`${relative}/${locale}.json: ${key} is not a string`)
        continue
      }
      let ast
      try {
        ast = parse(value)
      } catch (error) {
        findings.push(
          `${relative}/${locale}.json: ${key} does not compile: ${error.message}`,
        )
        continue
      }
      const expected = enArguments[key]
      if (expected) {
        const actual = argumentsOf(ast)
        const missing = [...expected].filter((name) => !actual.has(name))
        const extra = [...actual].filter((name) => !expected.has(name))
        if (missing.length || extra.length) {
          findings.push(
            `${relative}/${locale}.json: ${key} arguments differ from en.json` +
              (missing.length ? ` (missing ${missing.join(', ')})` : '') +
              (extra.length ? ` (extra ${extra.join(', ')})` : ''),
          )
        }
      }
      if (value === en[key] && !sameEverywhere(value)) {
        findings.push(`${relative}/${locale}.json: ${key} is the English text`)
      }
    }
  }
}

const PANEL_LANGUAGES = ['en', 'es', 'fr', 'hi', 'bn']
const placeholders = (value) =>
  [...String(value).matchAll(/\{\{\s*(\w+)\s*\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(', ')
const panelTables = []
for (const pkg of packageDirs(root)) {
  const dir = path.join(pkg, 'src/translations/languages')
  if (!existsSync(path.join(dir, 'en.ts'))) continue
  const byLanguage = {}
  for (const language of PANEL_LANGUAGES) {
    const table = await import(path.join(dir, `${language}.ts`))
    byLanguage[language] = table[`${language}Translations`]
    // A renamed table would otherwise compare as empty and pass.
    if (!byLanguage[language]) {
      findings.push(
        `${path.relative(root, dir)}/${language}.ts: no ${language}Translations export`,
      )
    }
  }
  panelTables.push([path.relative(root, dir), byLanguage])
}
// A move of the tables would otherwise leave this check reading nothing.
if (panelTables.length === 0) {
  findings.push('no panel tables under packages/*/src/translations/languages')
}
for (const [relative, byLanguage] of panelTables) {
  const en = flatten(byLanguage.en)
  for (const language of PANEL_LANGUAGES.slice(1)) {
    for (const [key, value] of Object.entries(flatten(byLanguage[language]))) {
      if (key in en && placeholders(value) !== placeholders(en[key])) {
        findings.push(
          `${relative} (${language}): ${key} has {{${placeholders(value)}}}, English {{${placeholders(en[key])}}}`,
        )
      }
    }
  }
}

if (findings.length > 0) {
  for (const finding of findings) console.error(`check-locales: ${finding}`)
  console.error(
    `check-locales: ${findings.length} finding(s) across ${dirs.length} message dir(s)`,
  )
  process.exit(1)
}
console.log(
  `check-locales: ${dirs.length} message dir(s), ${LOCALES.length} locales, 0 findings`,
)

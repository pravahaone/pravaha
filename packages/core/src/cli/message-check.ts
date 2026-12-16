// No relative import: the repository's `check-locales` loads this file
// straight from source.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import IntlMessageFormat from 'intl-messageformat'

/**
 * The parser's element types, as `@formatjs/icu-messageformat-parser` numbers
 * them.
 */
const TYPE = {
  argument: 1,
  number: 2,
  date: 3,
  time: 4,
  select: 5,
  plural: 6,
  tag: 8,
}

type Element = {
  children?: Element[]
  options?: Record<string, { value: Element[] }>
  type: number
  value: unknown
}

const parse = (message: string): Element[] =>
  new IntlMessageFormat(message, 'en').getAst() as unknown as Element[]

/** Returns every leaf, keyed by its path; arrays index like objects. */
const flatten = (
  value: unknown,
  prefix = '',
  out: Record<string, unknown> = {},
): Record<string, unknown> => {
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

/**
 * Returns the argument names a message uses, plural and select branches
 * included.
 */
const getArguments = (ast: Element[], out = new Set<string>()): Set<string> => {
  for (const element of ast) {
    if (
      element.type === TYPE.argument ||
      element.type === TYPE.number ||
      element.type === TYPE.date ||
      element.type === TYPE.time
    ) {
      out.add(String(element.value))
    } else if (element.type === TYPE.plural || element.type === TYPE.select) {
      out.add(String(element.value))
      for (const option of Object.values(element.options ?? {})) {
        getArguments(option.value, out)
      }
    } else if (element.type === TYPE.tag) {
      out.add(`<${String(element.value)}>`)
      getArguments(element.children ?? [], out)
    }
  }
  return out
}

/**
 * Returns whether a message reads the same in every language: a proper noun
 * or a symbol, or a message that is only its arguments and punctuation
 * (`{method}:`), since an argument's name is not text anyone reads.
 */
const sameEverywhere = (value: string): boolean =>
  !/\p{L}/u.test(value.replace(/\{\s*\w+\s*\}/g, '')) ||
  /^[A-Z][A-Za-z]*$/.test(value)

/**
 * Returns what is wrong with one language's messages against English: a key of
 * English that neither `messages` nor `shipped` (what the packages ship in
 * that language) has, a key English lacks, a message that does not
 * compile, and arguments other than English's. With `notEnglish`, a
 * message that is English's own text is one too. A key under one of
 * `open` may be one English lacks.
 */
export const checkMessages = (
  english: object,
  messages: object,
  options: { notEnglish?: boolean; open?: string[]; shipped?: object } = {},
): string[] => {
  const findings: string[] = []
  const en = flatten(english)
  const own = flatten(messages)
  const shipped = flatten(options.shipped ?? {})
  for (const key of Object.keys(en)) {
    if (!(key in own) && !(key in shipped)) findings.push(`missing ${key}`)
  }
  for (const [key, value] of Object.entries(own)) {
    if (!(key in en)) {
      if (!options.open?.some((prefix) => key.startsWith(prefix))) {
        findings.push(`${key} is not in English`)
      }
      continue
    }
    if (typeof value !== 'string') {
      findings.push(`${key} is not a string`)
      continue
    }
    let actual: Set<string>
    try {
      actual = getArguments(parse(value))
    } catch (error) {
      findings.push(`${key} does not compile: ${(error as Error).message}`)
      continue
    }
    try {
      const expected = getArguments(parse(String(en[key])))
      const missing = [...expected].filter((name) => !actual.has(name))
      const extra = [...actual].filter((name) => !expected.has(name))
      if (missing.length || extra.length) {
        findings.push(
          `${key} arguments differ from English` +
            (missing.length ? ` (missing ${missing.join(', ')})` : '') +
            (extra.length ? ` (extra ${extra.join(', ')})` : ''),
        )
      }
    } catch {
      // English's own message is reported where English is checked.
    }
    if (options.notEnglish && value === en[key] && !sameEverywhere(value)) {
      findings.push(`${key} is the English text`)
    }
  }
  return findings
}

/** Returns the messages of a JSON file. */
export const readMessages = (file: string): object =>
  JSON.parse(readFileSync(file, 'utf8')) as object

/**
 * Returns what is wrong with a package's message directory: `en.json` is
 * required and every message in it must compile, and each other language
 * beside it is held to it, a copy of the English text included.
 */
export const checkMessageDir = (dir: string): string[] => {
  const files = readdirSync(dir).filter((file) => file.endsWith('.json'))
  if (!files.includes('en.json')) return ['en.json: missing']
  const english = readMessages(join(dir, 'en.json'))
  const findings: string[] = []
  for (const [key, value] of Object.entries(flatten(english))) {
    try {
      parse(String(value))
    } catch (error) {
      findings.push(
        `en.json: ${key} does not compile: ${(error as Error).message}`,
      )
    }
  }
  for (const file of files) {
    if (file === 'en.json') continue
    let messages: object
    try {
      messages = readMessages(join(dir, file))
    } catch (error) {
      findings.push(`${file}: ${(error as Error).message}`)
      continue
    }
    findings.push(
      ...checkMessages(english, messages, { notEnglish: true }).map(
        (finding) => `${file}: ${finding}`,
      ),
    )
  }
  return findings
}

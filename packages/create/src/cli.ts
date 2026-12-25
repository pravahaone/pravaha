#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'

import { getClosure, MODULE_NAMES, MODULES, type ModuleName } from './catalog'
import { generateSitePalette, getPaletteName, isBrandColor } from './palette'
import { resolveOwnedRenderers } from './resolve-owned-renderers'
import { getDatabaseUrl, scaffold } from './scaffold'
import { isTimeZone, type Site } from './site'
import { TEMPLATE_ROOT } from './template'

// The `create-pravahaone` package starts this file too. Node keeps the path
// it was started by: that package's file, or a package manager's link to it.
const UNSCOPED = /^create-pravahaone(\.js)?$/.test(
  basename(process.argv[1] ?? ''),
)
const COMMAND = UNSCOPED ? 'create-pravahaone' : '@pravahaone/create'
const NAME = UNSCOPED ? 'pravahaone' : '@pravahaone'

// npm takes the scaffold's options after `--`. The others pass them on.
const USAGE = `Usage: npm create ${NAME} <directory> -- [options]
       pnpm create ${NAME} <directory> [options]${
         UNSCOPED ? '\n       npx create-pravahaone <directory> [options]' : ''
       }

  --modules <a,b>        modules to install beside the base (${MODULE_NAMES.filter((name) => !MODULES[name].base).join(', ')})
  --locales <en,es>      the languages the site publishes in
  --default-locale <en>  its default language, one of --locales
  --timezone <zone>      its IANA time zone (required)
  --brand <#rrggbb>      its brand color, which its own palette is generated from
  --currency <USD>       the currency it sells and takes donations in
  --db-connection-string <url>
                         its PostgreSQL database
  --name <name>          the app's package name (the directory's by default)
  --stays                with reservation, take stay requests (overnight bookings)
  --own <a,b>            renderers to own, copied and named in renderers.ts
                         (content-renderer-block-cta, content-renderer-listing-cards, …)
  --agents               let signed-in staff connect an AI agent (MCP), which drafts
                         posts as its person (--no-agents: off, the default)
  --agents-publish       let that agent also publish and delete posts where its
                         person may (--no-agents-publish: drafts only, the default)
  --cwd <path>           where a relative <directory> is read from
  -y, --yes              ask no questions; use the default for each option you
                         leave out (--timezone has no default)
  -h, --help             print this text`

/**
 * Returns the nearest folder at or above `from` that holds a workspace with
 * the reference app (`apps/starter`), or undefined.
 */
const workspaceAbove = (from: string): string | undefined => {
  for (let at = from; ; at = dirname(at)) {
    if (
      existsSync(join(at, 'pnpm-workspace.yaml')) &&
      existsSync(join(at, 'apps/starter/package.json'))
    ) {
      return at
    }
    if (dirname(at) === at) return undefined
  }
}

/** An npm package name, scoped or not, as npm accepts a new one. */
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

/** Returns a folder's name as a package name: `My Site` is `my-site`. */
const formatPackageName = (folder: string) =>
  folder
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')

/**
 * Returns the names of the workspace's packages under `apps/`, `packages/` and
 * `tools/`.
 */
const namesIn = (root: string): string[] =>
  ['apps', 'packages', 'tools'].flatMap((group) =>
    existsSync(join(root, group))
      ? readdirSync(join(root, group))
          .map((folder) => join(root, group, folder, 'package.json'))
          .filter((manifest) => existsSync(manifest))
          .map(
            (manifest) =>
              (JSON.parse(readFileSync(manifest, 'utf8')) as { name: string })
                .name,
          )
      : [],
  )

const list = (value: string) =>
  value
    .split(',')
    .map((each) => each.trim())
    .filter(Boolean)

const fail = (message: string): never => {
  console.error(`${COMMAND}: ${message}`)
  process.exit(1)
}

const readArgs = () =>
  parseArgs({
    allowNegative: true,
    allowPositionals: true,
    options: {
      agents: { type: 'boolean' },
      'agents-publish': { type: 'boolean' },
      brand: { type: 'string' },
      currency: { type: 'string' },
      cwd: { type: 'string' },
      'db-connection-string': { type: 'string' },
      'default-locale': { type: 'string' },
      help: { short: 'h', type: 'boolean' },
      locales: { type: 'string' },
      modules: { type: 'string' },
      name: { type: 'string' },
      own: { type: 'string' },
      stays: { type: 'boolean' },
      timezone: { type: 'string' },
      yes: { short: 'y', type: 'boolean' },
    },
  })

/** Returns what `read` returns, or ends the run with the reason it throws. */
const orFail = <T>(read: () => T): T => {
  try {
    return read()
  } catch (error) {
    return fail((error as Error).message)
  }
}

/** Returns language codes as BCP 47 writes them: `pt-br` is `pt-BR`. */
const readCodes = (codes: string[]): string[] => {
  const wrong = codes.filter((code) => {
    try {
      Intl.getCanonicalLocales(code)
      return false
    } catch {
      return true
    }
  })
  if (wrong.length > 0) {
    throw new Error(
      `${wrong.join(', ')}: not a language code. Use codes such as en or pt-BR.`,
    )
  }
  return Intl.getCanonicalLocales(codes)
}

const readTimezone = (zone: string): string => {
  // No default: the machine the site is made on may be in another zone.
  if (!zone) throw new Error('the site needs its time zone (--timezone).')
  if (!isTimeZone(zone)) throw new Error(`${zone} is not a time zone.`)
  return zone
}

const readCurrency = (text: string): string => {
  const currency = text.toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(`${currency} is not a currency code.`)
  }
  return currency
}

const main = async () => {
  let args: ReturnType<typeof readArgs>
  try {
    args = readArgs()
  } catch (error) {
    // The first sentence names the option. The rest is about `--`.
    const [reason] = (error as Error).message.split(/\.\s/)
    return fail(`${reason}. See --help.`)
  }
  const { positionals, values } = args
  if (values.help || positionals.length !== 1) {
    console.log(USAGE)
    process.exit(values.help ? 0 : 1)
  }

  const target = resolve(values.cwd ?? process.cwd(), positionals[0]!)
  if (existsSync(target) && !statSync(target).isDirectory()) {
    fail(`${target} is a file.`)
  }
  // A folder Finder has shown holds its `.DS_Store` and is still empty.
  if (
    existsSync(target) &&
    readdirSync(target).some((entry) => entry !== '.DS_Store')
  ) {
    fail(`${target} is not empty.`)
  }
  // Outside a Pravaha workspace the site stands alone, in any empty folder,
  // written from the template the package carries.
  const root = workspaceAbove(dirname(target))
  // Run from its source, the package has no template yet.
  if (!root && !existsSync(TEMPLATE_ROOT)) {
    fail('this copy has no template: build the package first.')
  }
  // An app sits in `apps/`, where the workspace's checks look for one; a
  // package under `packages/` would be held to a module's rules.
  const [group, inApps, ...deeper] = root
    ? relative(root, target).split(/[\\/]/)
    : []
  if (root && (group !== 'apps' || !inApps || deeper.length > 0)) {
    fail(`write the app as apps/<name> under ${root}.`)
  }
  const folder = basename(target)
  const name = values.name ?? formatPackageName(folder)
  if (!PACKAGE_NAME.test(name) || name.length > 214) {
    fail(
      `${name || folder} is not a package name: lowercase letters, digits, dots, hyphens and underscores (--name).`,
    )
  }
  if (root && namesIn(root).includes(name)) {
    fail(`the workspace already has a package named ${name} (--name).`)
  }

  const source = root ?? TEMPLATE_ROOT
  const offered = MODULE_NAMES.filter((name) => !MODULES[name].base)
  const readModules = (text: string) => {
    const modules = list(text)
    const unknown = modules.filter(
      (name) => !offered.some((module) => module === name),
    )
    if (unknown.length > 0) {
      throw new Error(`no module named ${unknown.join(', ')}.`)
    }
    const chosen = modules as ModuleName[]
    if (values.stays && !getClosure(chosen).includes('reservation')) {
      throw new Error('--stays needs the reservation module.')
    }
    return chosen
  }
  const readDefaultLocale = (text: string, locales: readonly string[]) => {
    const [code = ''] = readCodes([text])
    if (!locales.includes(code)) {
      throw new Error(
        `the default language (${code}) must be one of the site's languages: ${locales.join(', ')}.`,
      )
    }
    return code
  }
  const readLocales = (text: string) => {
    const locales = readCodes(list(text))
    // The first is offered as the default language, so there must be one.
    if (locales.length === 0) {
      throw new Error('the site needs at least one language (--locales).')
    }
    // Core's `pravaha.config.ts` takes a code of two to eight characters.
    const long = locales.filter((code) => code.length < 2 || code.length > 8)
    if (long.length > 0) {
      throw new Error(
        `${long.join(', ')}: a language code is two to eight characters.`,
      )
    }
    // `--default-locale` is not asked for, so the languages must hold it.
    if (values['default-locale'] !== undefined) {
      readDefaultLocale(values['default-locale'], locales)
    }
    return locales
  }
  const readBrand = (color: string) => {
    if (color && !isBrandColor(color)) {
      throw new Error(
        `${color} is not a color: give #rrggbb, or OKLCH as L,C,H.`,
      )
    }
    // The generator refuses a color that fails its contrast checks.
    if (color) {
      generateSitePalette({
        brand: color,
        label: name,
        name: getPaletteName(name),
        root: source,
      })
    }
    return color
  }
  const readOwned = (text: string) => {
    resolveOwnedRenderers(list(text), source)
    return list(text)
  }

  // Every option is read before the first question, so one that cannot be
  // used loses no answer.
  const read = <T>(value: string | undefined, reader: (text: string) => T) =>
    value === undefined ? undefined : orFail(() => reader(value))
  read(values['default-locale'], (text) => readCodes([text]))
  const given = {
    brand: read(values.brand, readBrand),
    currency: read(values.currency, readCurrency),
    locales: read(values.locales, readLocales),
    modules: read(values.modules, readModules),
    own: read(values.own, readOwned),
    timezone: read(values.timezone, readTimezone),
  }

  // Read line by line rather than by `question`, so answers piped in ahead
  // of their questions are kept.
  const prompt = createInterface({ input: process.stdin })
  const lines = prompt[Symbol.asyncIterator]()
  let ended = false
  const ask = async (question: string, fallback: string) => {
    if (values.yes) return fallback
    process.stdout.write(`${question} (${fallback}): `)
    const { done, value } = await lines.next()
    if (done) ended = true
    const answer = done ? '' : String(value).trim()
    return answer || fallback
  }
  /**
   * Asks until `reader` takes the answer. Only a terminal is asked again:
   * the next line piped in answers the next question.
   */
  const askFor = async <T>(
    question: string,
    fallback: string,
    reader: (text: string) => T,
  ): Promise<T> => {
    for (;;) {
      const answer = await ask(question, fallback)
      if (values.yes || ended || !process.stdin.isTTY) {
        return orFail(() => reader(answer))
      }
      try {
        return reader(answer)
      } catch (error) {
        console.error((error as Error).message)
      }
    }
  }

  if (given.modules === undefined && !values.yes) {
    console.log('Modules beside the base (content, profile, messaging):')
    for (const name of offered) {
      console.log(`  ${name.padEnd(13)} ${MODULES[name].summary}`)
    }
  }
  const modules = given.modules ?? (await askFor('Modules', '', readModules))
  // Stays are off unless asked for, and asked about only with reservation.
  const stays =
    getClosure(modules).includes('reservation') &&
    (values.stays ??
      /^y(es)?$/i.test(
        await ask('Take stay requests (overnight bookings)? yes or no', 'no'),
      ))
  const locales =
    given.locales ?? (await askFor('Languages', 'en', readLocales))
  const defaultLocale =
    values['default-locale'] === undefined
      ? await askFor('Default language', locales[0]!, (text) =>
          readDefaultLocale(text, locales),
        )
      : readDefaultLocale(values['default-locale'], locales)
  const timezone =
    given.timezone ??
    (await askFor(
      'Time zone, as an IANA name like America/New_York',
      '',
      readTimezone,
    ))
  const currency =
    given.currency ?? (await askFor('Currency', 'USD', readCurrency))
  // The palette is the site's own either way; with no color it
  // starts from the default theme's seeds.
  const brand =
    given.brand ??
    (await askFor(
      'Brand color, #rrggbb (none: the default theme)',
      '',
      readBrand,
    ))
  const databaseUrl =
    values['db-connection-string'] ??
    (await ask('PostgreSQL connection string', getDatabaseUrl(name)))
  const yes = async (question: string, flag: boolean | undefined) =>
    flag ?? /^y(es)?$/i.test(await ask(`${question} y/n`, 'n'))
  const agents = await yes(
    'Let signed-in staff connect an AI agent (MCP)?',
    values.agents,
  )
  const publish =
    agents &&
    (await yes(
      'Let that agent also publish and delete posts, where its person may?',
      values['agents-publish'],
    ))
  prompt.close()

  const site: Site = {
    ...(agents ? { agents: { publish } } : {}),
    ...(brand ? { brand } : {}),
    currency,
    defaultLocale,
    locales,
    name,
    timezone,
  }
  let written: string[] = []
  try {
    written = scaffold({
      plan: {
        databaseUrl,
        modules,
        own: given.own,
        site,
        stays,
        workspace: Boolean(root),
      },
      reference: join(source, 'apps/starter'),
      target,
    })
  } catch (error) {
    fail((error as Error).message)
  }
  // Inside a workspace the commands run from its root and name the app; a
  // site that stands alone runs them in its own folder.
  const from = root ?? resolve(values.cwd ?? process.cwd())
  const pnpm = root ? `pnpm --filter ${name}` : 'pnpm'
  const enter =
    root || target === from ? '' : `  cd ${relative(from, target)}\n`
  // The address offered holds a placeholder, which signs in to no database.
  const password = databaseUrl.includes('<password>')
    ? `
DATABASE_URL in .env.local still holds the placeholder <password>. Put the
database's real password there before the next command: no command that
reaches the database works until you do.
`
    : ''
  console.log(
    `\nWrote ${written.length} files for ${getClosure(modules).join(', ')} into ${relative(from, target) || folder}.

Its .env.local holds a generated value for each secret, the database's
connection string (DATABASE_URL; Payload creates the database when it first
connects) and the site's address in development (NEXT_PUBLIC_SERVER_URL);
every other setting is commented out, and .env.example says what each does.
The two access files (access-check.json, access-endpoints.json) list every
module's operations and endpoints until access:check --prune fits them to
those installed.
${password}
Next:
${enter}  pnpm install
  ${pnpm} payload access:check --prune
  ${pnpm} payload generate:types
  ${pnpm} payload migrate:regenerate
  ${pnpm} payload migrate
  ${pnpm} dev

Then uncomment EMAIL_SINK_DIR in .env.local (or set up a mail provider),
sign up on the site, open the verification link from the newest file in
.email-sink, and make that account the superuser:
  ${pnpm} payload users:grant-role you@example.org core:superuser
The staff panel (/admin) has no first-account form: accounts are the site's.
A production build (build, then start) opens /admin to that account only
once it has turned on two-step verification, from its security page on the
site; dev does not ask for it.
Then make a page whose slug is "home": until there is one, the site's root
answers 404. Publish the terms of use before you invite anyone: until they
are published, a sign-up records no acceptance.

The guides are at https://pravahaone.dev/pravaha/.`,
  )
}

await main()

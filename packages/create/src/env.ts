import { randomBytes } from 'node:crypto'

import type { ModuleName } from './catalog'
import type { Installed } from './layout-files'

/**
 * The reference app's `.env.example` sections, by title, and the module
 * whose variables each holds. What precedes the first section (the
 * database, Payload's secret, the site's address) every site has.
 */
export const ENV_SECTIONS: Readonly<Record<string, ModuleName>> = {
  'Accounts and access': 'profile',
  'Addresses (Google Maps Platform)': 'content',
  'Alt text': 'content',
  'Reservation: stays, events and registrations': 'reservation',
  'Bot check (Cloudflare Turnstile)': 'content',
  'Development mail sink': 'messaging',
  'Field encryption': 'profile',
  'Jobs and preview': 'content',
  Newsletter: 'subscription',
  'Outbound email': 'messaging',
  'Payments (Stripe)': 'payment',
  'Phone wallets': 'reservation',
  'Sign-in (Better Auth)': 'profile',
  Storage: 'content',
  'Text messages': 'messaging',
  Translation: 'translate',
}

const SECTION = /^# --- (.+?) -+$/

/**
 * What the reference app's `.env.example` says of its own scripts, suites
 * and seed, none of which a site gets: each passage, and what the site's
 * example says in its place.
 */
const REFERENCE_ONLY: readonly (readonly [RegExp | string, string])[] = [
  [' Unset: no limit. The e2e suite sets one.\n', ' Unset: no limit.\n'],
  [
    / Make a new one before then,\n# with the starter's script:\n#   pnpm starter apple:client-secret [^]*?--key-path <path-to\.p8>\n/,
    ' Make a new one before then.\n# This site has no script that makes one.\n',
  ],
  [
    ' It is for development and the e2e\n#     suite, which uses it by default.\n',
    ' It is for development.\n',
  ],
  [
    " in a production build only. It is for the e2e suite's production build.\n",
    ' in a production build only.\n',
  ],
  [
    /# Lets the starter's `payload seed` clear [^]*?\n# PRAVAHA_ALLOW_SEED=wipe-and-seed\n\n/,
    '',
  ],
  [
    /# With all three keys set, the starter's e2e suite [^]*?`pnpm starter stripe:sandbox` turns it on\.\n/,
    '',
  ],
]

/**
 * Returns the reference app's `.env.example` as a site reads it, without
 * what {@link REFERENCE_ONLY} names. Throws on a passage the example no
 * longer holds once, so that a reworded example cannot carry it to a site.
 */
const forSite = (example: string): string =>
  REFERENCE_ONLY.reduce((text, [passage, replacement]) => {
    if (text.split(passage).length !== 2) {
      throw new Error(
        `The reference app's .env.example does not hold ${String(passage)} once: fit REFERENCE_ONLY to it.`,
      )
    }
    return text.replace(passage, replacement)
  }, example)

/**
 * Returns the site's `.env.example`: the reference app's, without the
 * sections of the modules it does not install and without what it says of
 * its own scripts, suites and seed. Throws on a section
 * {@link ENV_SECTIONS} does not name, as on an unclassified file.
 */
export const buildEnvExampleFile = (
  example: string,
  installed: Installed,
): string => {
  const unnamed = example
    .split('\n')
    .flatMap((line) => SECTION.exec(line)?.[1] ?? [])
    .find((title) => !ENV_SECTIONS[title])
  if (unnamed !== undefined) {
    throw new Error(
      `The reference app's .env.example section "${unnamed}" names no module: add it to ENV_SECTIONS.`,
    )
  }
  let keep = true
  return forSite(example)
    .split('\n')
    .filter((line) => {
      const title = SECTION.exec(line)?.[1]
      if (title !== undefined) keep = installed.has(ENV_SECTIONS[title]!)
      return keep
    })
    .join('\n')
}

/** The secrets a site signs and encrypts with, each generated for it. */
const SECRETS = [
  'BETTER_AUTH_SECRET',
  'CRON_SECRET',
  'FIELD_ENCRYPTION_KEYS',
  'PAYLOAD_SECRET',
  'PREVIEW_SECRET',
] as const

const ENV_HEADER = `# Written by @pravahaone/create: a generated value for each secret, the
# database's connection string, the site's address in development
# (NEXT_PUBLIC_SERVER_URL), and every other setting commented out as the
# example gives it. It holds secrets: never commit it.
#
`

/**
 * Returns `.env.local` from the site's `.env.example`: a generated value for
 * each secret, the database's connection string, the site's address in
 * development, and every other assignment commented out, since the example's
 * values are placeholders a reader takes as set. Throws when the example
 * lacks one of the variables it sets.
 */
export const buildEnvFile = (
  example: string,
  {
    databaseUrl,
    secret = () => randomBytes(32).toString('hex'),
  }: { databaseUrl: string; secret?: () => string },
): string => {
  const written: Record<string, string> = {
    DATABASE_URL: databaseUrl,
    NEXT_PUBLIC_SERVER_URL: 'http://localhost:3000',
    ...Object.fromEntries(SECRETS.map((name) => [name, secret()])),
  }
  const seen = new Set<string>()
  const lines = example.split('\n').map((line) => {
    const name = /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1]
    if (!name) return line
    if (!(name in written)) return `# ${line}`
    seen.add(name)
    return `${name}=${written[name]}`
  })
  const missing = Object.keys(written).filter((name) => !seen.has(name))
  if (missing.length > 0) {
    throw new Error(
      `The reference app's .env.example sets no ${missing.join(', ')}.`,
    )
  }
  return `${ENV_HEADER}${lines.join('\n')}`
}

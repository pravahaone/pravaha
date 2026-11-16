import { randomBytes } from 'node:crypto'

import type { ModuleName } from './catalog'
import type { Installed } from './chrome'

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
 * Returns the site's `.env.example`: the reference app's, without the
 * sections of the modules it does not install. Throws on a section
 * {@link ENV_SECTIONS} does not name, as on an unclassified file.
 */
export const envExampleFile = (
  example: string,
  installed: Installed,
): string => {
  let keep = true
  return example
    .split('\n')
    .filter((line) => {
      const title = SECTION.exec(line)?.[1]
      if (title !== undefined) {
        const owner = ENV_SECTIONS[title]
        if (!owner) {
          throw new Error(
            `The reference app's .env.example section "${title}" names no module: add it to ENV_SECTIONS.`,
          )
        }
        keep = installed.has(owner)
      }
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

const ENV_HEADER = `# Written by create-pravahaone: a generated value for each secret, this
# app's own database on this machine, a mail sink for development, and every
# other setting commented out as the example gives it. It holds secrets:
# never commit it.
#
`

/**
 * `.env.local` from the site's `.env.example`: a generated value
 * for each secret, the app's own database on this machine, the site's
 * address in development, the mail sink, and every other assignment commented out,
 * since the example's values are placeholders a reader takes as set.
 */
export const envFile = (
  example: string,
  {
    database,
    secret = () => randomBytes(32).toString('hex'),
  }: { database: string; secret?: () => string },
): string => {
  const written: Record<string, string> = {
    DATABASE_URL: `postgresql://127.0.0.1:5432/${database}`,
    // The first sign-up's verification link, with no mail provider yet.
    MAIL_SINK_DIR: '.mail-sink',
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

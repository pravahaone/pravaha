import { formatAdminURL } from 'payload/shared'

import {
  SERVER_URL_VARS,
  getServerUrlFrom,
  getServerUrlSource,
} from './get-server-url'
import { parseEnvBoolean, parseEnvCount } from './parsers'
import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigEntry,
  type ConfigWarning,
} from './report'

const BOOTSTRAP_VAR = 'BOOTSTRAP_ADMIN_EMAILS'
const CRON_VAR = 'CRON_SECRET'
const {
  configured: SERVER_URL_VAR,
  preview: PREVIEW_SERVER_URL_VAR,
  vercelEnv: VERCEL_ENV_VAR,
  vercelProduction: VERCEL_PRODUCTION_URL_VAR,
  vercelUrl: VERCEL_URL_VAR,
} = SERVER_URL_VARS
const VERCEL_BRANCH_URL_VAR = 'VERCEL_BRANCH_URL'
const REFUSE_SEARCH_ENGINES_VAR = 'REFUSE_SEARCH_ENGINES'
const POOL_TIMEOUT_VAR = 'DATABASE_POOL_TIMEOUT_MS'
const IDLE_TRANSACTION_VAR = 'DATABASE_IDLE_TRANSACTION_TIMEOUT_MS'

const parseEmails = (raw: string | undefined): string[] | undefined => {
  if (raw === undefined) return undefined
  const emails = raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  return emails.length > 0 ? emails : undefined
}

/**
 * Returns the accounts granted `core:superuser` on every boot; empty when
 * unset.
 */
export const getBootstrapAdminEmails = (): string[] =>
  parseEmails(process.env[BOOTSTRAP_VAR]) ?? []

/** An environment, as `process.env` holds one. */
type Env = Record<string, string | undefined>

/** Returns whether the deployment is a Vercel preview. */
const isVercelPreview = (env: Env): boolean => env[VERCEL_ENV_VAR] === 'preview'

/**
 * Returns every origin the site answers at, `getServerUrlFrom`'s first: a
 * Vercel preview at its deployment's address and its branch's
 * (`VERCEL_BRANCH_URL`), or at `PREVIEW_SERVER_URL` alone when that is set;
 * anywhere else at the one.
 */
export const getSiteOrigins = (env: Env): string[] => {
  const server = getServerUrlSource(env)
  if (server.envVar === PREVIEW_SERVER_URL_VAR) return [server.url]
  const branch = isVercelPreview(env)
    ? env[VERCEL_BRANCH_URL_VAR]?.trim()
    : undefined
  return [...new Set([server.url, ...(branch ? [`https://${branch}`] : [])])]
}

/**
 * Returns Payload's `serverURL` in an environment: the site's origin where
 * the site answers at one. A preview that answers at two gets none, so the
 * admin panel calls the address it was opened at, whose cookies it holds,
 * rather than the other.
 */
export const getPayloadServerUrl = (env: Env): string | undefined => {
  const origins = getSiteOrigins(env)
  return origins.length === 1 ? origins[0] : undefined
}

/**
 * Returns a link into the admin panel, for an email to staff: the panel is
 * wherever the site's `routes.admin` puts it, not at a path a module may
 * assume. It is built by Payload's own `formatAdminURL`, so a `basePath` and
 * a trailing slash follow the application's, as they do in the panel's links.
 *
 * @example
 * ```ts
 * formatPanelUrl(payload, `/collections/${ORDERS_SLUG}/${orderId}`)
 * ```
 */
export const formatPanelUrl = (
  payload: { config: { routes: { admin: string }; serverURL?: string } },
  path: '' | `/${string}` = '',
): string =>
  formatAdminURL({
    adminRoute: payload.config.routes.admin,
    includeBasePath: true,
    path,
    serverURL: payload.config.serverURL,
  })

/**
 * Returns the site's address for a link written on the server: Payload's
 * `serverURL`, or, on a preview that answers at two addresses and so gives
 * Payload none, the address of that deployment.
 */
export const getSiteUrl = (
  payload: { config: { serverURL?: string } },
  env: Env = process.env,
): string => payload.config.serverURL || getServerUrlFrom(env)

/**
 * Returns a URL a server-side fetch or an email can use, against the site's
 * address (`getSiteUrl`): an upload's `url` is a bare path when the file is
 * served through the application and absolute when a bucket serves it, and this
 * is the one place that difference is resolved.
 */
export const getAbsoluteUrl = (
  payload: { config: { serverURL?: string } },
  target: string,
  env: Env = process.env,
): string => new URL(target, getSiteUrl(payload, env)).toString()

/**
 * Returns whether the deployment tells search engines to stay away, in
 * `robots.txt`, on its pages and by offering no sitemap: as
 * `REFUSE_SEARCH_ENGINES` says, else on a Vercel preview alone.
 */
export const shouldRefuseSearchEngines = (env: Env = process.env): boolean =>
  parseEnvBoolean(env[REFUSE_SEARCH_ENGINES_VAR]) ?? isVercelPreview(env)

/**
 * The length under which the boot report warns that the cron secret can be
 * guessed.
 */
const SHORTEST_CRON_SECRET = 32

/** Returns the bearer token a scheduler presents to run the job queue. */
export const getCronSecret = (): string | undefined =>
  process.env[CRON_VAR]?.trim() || undefined

/**
 * Returns the boot report's domain for the platform's own environment: the
 * variables core reads, and the database bounds a site's adapter reads.
 * Every other variable is a module's, described beside its reader.
 */
export const describePlatform: ConfigDescriber = (env) => {
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []

  const emails = resolveEntry<string[]>({
    envVar: BOOTSTRAP_VAR,
    fallback: [],
    name: 'bootstrap admins',
    parsed: parseEmails(process.env[BOOTSTRAP_VAR]),
    raw: process.env[BOOTSTRAP_VAR],
    render: (value) => (value.length ? value.join(', ') : '(none)'),
  })
  entries.push(emails.entry)
  if (emails.warning) warnings.push(emails.warning)

  const server = getServerUrlSource(env)
  const origins = getSiteOrigins(env)
  entries.push({
    envVar: server.envVar,
    name: 'server URL',
    note:
      origins.length > 1
        ? `a preview, also at ${origins.slice(1).join(', ')}: links and auth mail use this one, Payload's serverURL is left unset`
        : 'Payload’s serverURL, the origin of every absolute link and of auth',
    source: server.envVar ? 'env' : 'default',
    value: server.url,
  })
  if (server.refusedPreview) {
    warnings.push({
      envVar: PREVIEW_SERVER_URL_VAR,
      message: `"${server.refusedPreview}" is not an http or https address; ${server.url} is used instead.`,
    })
  }
  if (server.refused) {
    warnings.push({
      envVar: SERVER_URL_VAR,
      message: `"${server.refused}" is not an http or https address; ${server.url} is used instead.`,
    })
  } else if (!server.envVar && env.NODE_ENV === 'production') {
    warnings.push({
      envVar: SERVER_URL_VAR,
      message: `UNSET in a production build. Every absolute link (auth mail, receipts, feeds, the sitemap) points at ${server.url}, and sign-in from any other address is refused. Set it to the site's address; on Vercel the deployment supplies it.`,
    })
  }

  const engines = resolveEntry<boolean>({
    envVar: REFUSE_SEARCH_ENGINES_VAR,
    fallback: isVercelPreview(env),
    name: 'search engines',
    parsed: parseEnvBoolean(env[REFUSE_SEARCH_ENGINES_VAR]),
    raw: env[REFUSE_SEARCH_ENGINES_VAR],
    render: (refused) =>
      refused
        ? 'refused: robots.txt disallows every path, pages carry noindex'
        : 'welcome',
  })
  entries.push(engines.entry)
  if (engines.warning) warnings.push(engines.warning)

  entries.push({
    envVar: CRON_VAR,
    name: 'cron secret',
    source: getCronSecret() ? 'env' : 'default',
    value: getCronSecret()
      ? '(set)'
      : '(unset: only admins can run the job queue)',
  })
  const cron = getCronSecret()
  // The platform's cron is the only runner of the queue, and it is refused
  // without the secret, so in production nothing scheduled would run.
  if (!cron && env.NODE_ENV === 'production') {
    warnings.push({
      envVar: CRON_VAR,
      message:
        "UNSET in a production build. The hosting platform's cron cannot run the job queue, so nothing scheduled runs: held card payments are never captured, and lapses, reminders, mail retries, the bank feed and scheduled publishing stop. Set it to: openssl rand -hex 32",
    })
  }
  if (cron && cron.length < SHORTEST_CRON_SECRET) {
    warnings.push({
      envVar: CRON_VAR,
      message: `Shorter than ${SHORTEST_CRON_SECRET} characters, so it can be guessed, and the job queue run by anyone. Generate one with: openssl rand -hex 32`,
    })
  }

  for (const [envVar, name, fallback] of [
    [POOL_TIMEOUT_VAR, 'connection wait', 30_000],
    [IDLE_TRANSACTION_VAR, 'idle transaction', 0],
  ] as const) {
    const bound = resolveEntry<number>({
      envVar,
      fallback,
      name,
      parsed: parseEnvCount(env[envVar]),
      raw: env[envVar],
      render: (ms) => (ms ? `${ms} ms` : '(no bound)'),
    })
    entries.push(bound.entry)
    if (bound.warning) warnings.push(bound.warning)
  }

  return {
    domain: 'platform',
    entries,
    knownEnvVars: [
      BOOTSTRAP_VAR,
      CRON_VAR,
      IDLE_TRANSACTION_VAR,
      POOL_TIMEOUT_VAR,
      PREVIEW_SERVER_URL_VAR,
      REFUSE_SEARCH_ENGINES_VAR,
      SERVER_URL_VAR,
      VERCEL_BRANCH_URL_VAR,
      VERCEL_ENV_VAR,
      VERCEL_PRODUCTION_URL_VAR,
      VERCEL_URL_VAR,
    ],
    warnings,
  }
}

/** An environment, as `process.env` holds one. */
type Env = Record<string, string | undefined>

/** The variables the site's origin is read from. */
export const SERVER_URL_VARS = {
  configured: 'NEXT_PUBLIC_SERVER_URL',
  vercelEnv: 'VERCEL_ENV',
  vercelProduction: 'VERCEL_PROJECT_PRODUCTION_URL',
  vercelUrl: 'VERCEL_URL',
} as const

const {
  configured: SERVER_URL_VAR,
  vercelEnv: VERCEL_ENV_VAR,
  vercelProduction: VERCEL_PRODUCTION_URL_VAR,
  vercelUrl: VERCEL_URL_VAR,
} = SERVER_URL_VARS

const LOOPBACK = new Set(['127.0.0.1', '[::1]', 'localhost'])

/**
 * Returns whether an address is this machine's, as it is when the
 * end-to-end tests run a production build.
 */
export const isThisMachine = (url: string | undefined): boolean =>
  URL.canParse(url ?? '') && LOOPBACK.has(new URL(url!).hostname)

/** Returns the origin of an http or https address, else undefined. */
const parseOrigin = (raw: string | undefined): string | undefined => {
  const value = raw?.trim()
  if (!value || !URL.canParse(value)) return undefined
  const url = new URL(value)
  return url.protocol === 'http:' || url.protocol === 'https:'
    ? url.origin
    : undefined
}

/**
 * Returns where the site's origin comes from, and the origin; a value that is
 * not an http or https address is returned as `refused`, for the report.
 */
export const getServerUrlSource = (
  env: Env,
): { envVar?: string; refused?: string; url: string } => {
  // A preview answers at its own address, and its mail links back to it.
  const preview =
    env[VERCEL_ENV_VAR] === 'preview' ? env[VERCEL_URL_VAR]?.trim() : undefined
  if (preview) return { envVar: VERCEL_URL_VAR, url: `https://${preview}` }
  const production = env[VERCEL_PRODUCTION_URL_VAR]?.trim()
  if (production) {
    return { envVar: VERCEL_PRODUCTION_URL_VAR, url: `https://${production}` }
  }
  const configured = parseOrigin(env[SERVER_URL_VAR])
  if (configured) return { envVar: SERVER_URL_VAR, url: configured }
  const refused = env[SERVER_URL_VAR]?.trim()
  return { ...(refused ? { refused } : {}), url: 'http://localhost:3000' }
}

/**
 * Returns the site's origin: a Vercel preview's own address, else Vercel's
 * production address, else `NEXT_PUBLIC_SERVER_URL`'s origin, else localhost.
 */
export const getServerUrlFrom = (env: Env): string =>
  getServerUrlSource(env).url

/** Returns the site's origin in this process's environment. */
export const getServerUrl = (): string => getServerUrlFrom(process.env)

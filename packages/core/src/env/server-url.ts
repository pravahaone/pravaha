/** An environment, as `process.env` holds one. */
type Env = Record<string, string | undefined>

const SERVER_URL_VAR = 'NEXT_PUBLIC_SERVER_URL'
const VERCEL_ENV_VAR = 'VERCEL_ENV'
const VERCEL_PRODUCTION_URL_VAR = 'VERCEL_PROJECT_PRODUCTION_URL'
const VERCEL_URL_VAR = 'VERCEL_URL'

/** Returns the origin of an http or https address, else undefined. */
const originOf = (raw: string | undefined): string | undefined => {
  const value = raw?.trim()
  if (!value || !URL.canParse(value)) return undefined
  const url = new URL(value)
  return url.protocol === 'http:' || url.protocol === 'https:'
    ? url.origin
    : undefined
}

/**
 * Returns the variable the site's origin comes from in an environment, and
 * the origin. A `NEXT_PUBLIC_SERVER_URL` that is not an http or https
 * address is left out and returned as `refused`, for the boot report to warn.
 */
export const serverUrlSource = (
  env: Env,
): { envVar?: string; refused?: string; url: string } => {
  // A preview deployment answers at its own address, so its panel calls its
  // own API and its mail links back to it, not to production.
  const preview =
    env[VERCEL_ENV_VAR] === 'preview' ? env[VERCEL_URL_VAR]?.trim() : undefined
  if (preview) return { envVar: VERCEL_URL_VAR, url: `https://${preview}` }
  const production = env[VERCEL_PRODUCTION_URL_VAR]?.trim()
  if (production) {
    return { envVar: VERCEL_PRODUCTION_URL_VAR, url: `https://${production}` }
  }
  const configured = originOf(env[SERVER_URL_VAR])
  if (configured) return { envVar: SERVER_URL_VAR, url: configured }
  const refused = env[SERVER_URL_VAR]?.trim()
  return { ...(refused ? { refused } : {}), url: 'http://localhost:3000' }
}

/**
 * The site's absolute origin in an environment: on a Vercel preview the
 * deployment's own address, on Vercel otherwise its production address,
 * else the origin of `NEXT_PUBLIC_SERVER_URL`, else the local dev server.
 * Every absolute link is built on it, and Better Auth's base URL is it.
 */
export const serverUrlFrom = (env: Env): string => serverUrlSource(env).url

/** The site's absolute origin in this process's environment (`serverUrlFrom`). */
export const serverUrl = (): string => serverUrlFrom(process.env)

/** An environment, as `process.env` holds one. */
type Env = Record<string, string | undefined>

/** The variables the site's origin is read from. */
export const SERVER_URL_VARS = {
  configured: 'NEXT_PUBLIC_SERVER_URL',
  preview: 'PREVIEW_SERVER_URL',
  vercelEnv: 'VERCEL_ENV',
  vercelProduction: 'VERCEL_PROJECT_PRODUCTION_URL',
  vercelUrl: 'VERCEL_URL',
} as const

const {
  configured: SERVER_URL_VAR,
  preview: PREVIEW_SERVER_URL_VAR,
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
 * Returns the site's origin and its source when `PREVIEW_SERVER_URL` does not
 * apply. Throws in Vercel production for a `NEXT_PUBLIC_SERVER_URL` that is
 * this machine's: sign-in and links in mail would point there, and the checks
 * that spare a local build would not run.
 */
const getDefaultSource = (
  env: Env,
): { envVar?: string; refused?: string; url: string } => {
  // A preview answers at its own address, and its mail links back to it.
  const preview =
    env[VERCEL_ENV_VAR] === 'preview' ? env[VERCEL_URL_VAR]?.trim() : undefined
  if (preview) return { envVar: VERCEL_URL_VAR, url: `https://${preview}` }
  const configured = parseOrigin(env[SERVER_URL_VAR])
  if (env[VERCEL_ENV_VAR] === 'production' && isThisMachine(configured)) {
    throw new Error(
      `${SERVER_URL_VAR} is "${configured}" in a Vercel production deployment. Set it to the site's address, or remove it to use Vercel's own.`,
    )
  }
  if (configured) return { envVar: SERVER_URL_VAR, url: configured }
  const refused = env[SERVER_URL_VAR]?.trim()
  const production = env[VERCEL_PRODUCTION_URL_VAR]?.trim()
  return {
    ...(production ? { envVar: VERCEL_PRODUCTION_URL_VAR } : {}),
    ...(refused ? { refused } : {}),
    url: production ? `https://${production}` : 'http://localhost:3000',
  }
}

/**
 * Returns where the site's origin comes from, and the origin. A value that
 * is not an http or https address is returned for the report: as `refused`
 * for `NEXT_PUBLIC_SERVER_URL`, as `refusedPreview` for
 * `PREVIEW_SERVER_URL`, which is read on a Vercel preview only.
 */
export const getServerUrlSource = (
  env: Env,
): {
  envVar?: string
  refused?: string
  refusedPreview?: string
  url: string
} => {
  const told =
    env[VERCEL_ENV_VAR] === 'preview'
      ? env[PREVIEW_SERVER_URL_VAR]?.trim()
      : undefined
  const lasting = parseOrigin(told)
  if (lasting) return { envVar: PREVIEW_SERVER_URL_VAR, url: lasting }
  return {
    ...getDefaultSource(env),
    ...(told ? { refusedPreview: told } : {}),
  }
}

/**
 * Returns the site's origin: on a Vercel preview `PREVIEW_SERVER_URL`'s
 * origin, else the preview's own address; anywhere else
 * `NEXT_PUBLIC_SERVER_URL`'s origin, else Vercel's production address, else
 * localhost.
 */
export const getServerUrlFrom = (env: Env): string =>
  getServerUrlSource(env).url

/** Returns the site's origin in this process's environment. */
export const getServerUrl = (): string => getServerUrlFrom(process.env)

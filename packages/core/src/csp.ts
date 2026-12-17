import { parseStorageProvider } from './env/storage-provider'

/** An environment, as `process.env` holds one. */
type Env = Record<string, string | undefined>

/**
 * Sources by directive, as a site adds them:
 * `{ 'img-src': ['https://cdn.example.org'] }`.
 */
export type PolicySources = Readonly<Record<string, readonly string[]>>

/** A rule of `headers()` in `next.config.ts`. */
export type PolicyHeader = {
  headers: { key: string; value: string }[]
  source: string
}

/**
 * Returns what every page and the admin panel may load: the site's own files,
 * inline scripts and styles (Next writes its page data as inline scripts, and a
 * nonce would make every static page render per request), images from `blob:`
 * and `data:` URLs, and nothing framed from or posted to elsewhere.
 */
const getBaseSources = (env: Env): PolicySources => ({
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    // React rebuilds server error stacks with `eval` in development only.
    ...(env.NODE_ENV === 'development' ? ["'unsafe-eval'"] : []),
  ],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'blob:', 'data:'],
  'media-src': ["'self'"],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'frame-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'self'"],
})

const merge = (...all: PolicySources[]): Record<string, string[]> => {
  const merged: Record<string, string[]> = {}
  for (const sources of all) {
    for (const [name, values] of Object.entries(sources)) {
      merged[name] = [...new Set([...(merged[name] ?? []), ...values])]
    }
  }
  return merged
}

const set = (value: string | undefined) => Boolean(value?.trim())

/**
 * Returns Turnstile's sources, on the pages' forms, where its site key is set.
 */
const getTurnstileSources = (env: Env): PolicySources =>
  // Cloudflare's CSP reference lists these two; the widget's script is
  // `https://challenges.cloudflare.com/turnstile/v0/api.js`.
  set(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
    ? {
        'frame-src': ['https://challenges.cloudflare.com'],
        'script-src': ['https://challenges.cloudflare.com'],
      }
    : {}

/**
 * Returns the sources of Google's address lookup, on the pages and in the
 * admin panel, where its key is set.
 */
const getGoogleSources = (env: Env): PolicySources =>
  // Address lookup and validation. The script is
  // `https://maps.googleapis.com/maps/api/js`; the rest is Google's CSP guide
  // for the Maps JavaScript API, unverified in a browser for Places and
  // Address Validation, and without the `'unsafe-eval'` the guide lists.
  set(env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY)
    ? {
        'connect-src': ['https://*.googleapis.com', 'https://*.gstatic.com'],
        'font-src': ['https://fonts.gstatic.com'],
        'img-src': ['https://*.googleapis.com', 'https://*.gstatic.com'],
        'script-src': ['https://maps.googleapis.com'],
        'style-src': ['https://fonts.googleapis.com'],
        // With `worker-src` set, the site's own workers need `'self'` there.
        'worker-src': ["'self'", 'blob:'],
      }
    : {}

/**
 * Returns the origins of the S3 endpoint, path-style and virtual-hosted, where
 * the site stores its files on S3.
 */
const getBucketOrigins = (env: Env): string[] => {
  const endpoint =
    parseStorageProvider(env.STORAGE_PROVIDER) === 's3' &&
    URL.canParse(env.S3_ENDPOINT ?? '')
      ? new URL(env.S3_ENDPOINT!).host
      : undefined
  return endpoint ? [`https://${endpoint}`, `https://*.${endpoint}`] : []
}

/**
 * Returns what the pages load from the bucket: a private file's route
 * redirects to a signed URL there, and the browser checks the page's policy
 * again after the redirect.
 */
const getBucketSources = (env: Env): PolicySources => ({
  'img-src': getBucketOrigins(env),
})

/** Returns what Payload's admin panel loads beyond the pages' services. */
const getPanelServiceSources = (env: Env): PolicySources[] => {
  const bucket = getBucketOrigins(env)
  return [
    {
      // Payload's code editor: Monaco from jsDelivr (`@monaco-editor/loader`'s
      // default), its workers made from `blob:` URLs, its icon font a `data:`
      // URL in its stylesheet. A font from jsDelivr itself is unverified.
      'font-src': ['https://cdn.jsdelivr.net', 'data:'],
      'script-src': ['https://cdn.jsdelivr.net'],
      'style-src': ['https://cdn.jsdelivr.net'],
      'worker-src': ["'self'", 'blob:'],
      // Upload previews before the file is sent.
      'media-src': ['blob:'],
    },
    // Uploads go from the browser to the bucket, private files to signed URLs.
    {
      'connect-src': bucket,
      'img-src': bucket,
      'media-src': bucket,
    },
    // The bank feed's Stripe.js, as Stripe's security guide lists it.
    set(env.STRIPE_PUBLISHABLE_KEY)
      ? {
          'connect-src': ['https://api.stripe.com'],
          'frame-src': [
            'https://*.js.stripe.com',
            'https://js.stripe.com',
            'https://hooks.stripe.com',
          ],
          'script-src': ['https://*.js.stripe.com', 'https://js.stripe.com'],
        }
      : {},
  ]
}

/** Returns the policy's header value: the base, then what `sources` add. */
const serialize = (sources: Record<string, string[]>, https: boolean) =>
  [
    ...Object.entries(sources).map(([name, values]) =>
      [name, ...values].join(' '),
    ),
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ')

/**
 * Returns the `Content-Security-Policy` rules for `headers()` in
 * `next.config.ts`: one for the pages and one for the admin panel, on paths
 * that never overlap, since a browser enforces every policy a response carries.
 * `/api` gets neither: Payload sets its own on the files it serves. `site` and
 * `panel` are the origins a site adds; the services an environment variable
 * turns on are added here.
 */
export const contentSecurityPolicy = ({
  adminRoute,
  env,
  panel = {},
  serverUrl,
  site = {},
}: {
  /** Where the admin panel is, `routes.admin`. */
  adminRoute: `/${string}`
  /** The environment, `process.env`: the services it turns on are added. */
  env: Env
  panel?: PolicySources
  /** The site's own origin; `https` turns on `upgrade-insecure-requests`. */
  serverUrl: string
  site?: PolicySources
}): PolicyHeader[] => {
  const https = serverUrl.startsWith('https:')
  const base = getBaseSources(env)
  const pages = merge(
    base,
    site,
    getTurnstileSources(env),
    getGoogleSources(env),
    getBucketSources(env),
  )
  const staff = merge(
    base,
    panel,
    getGoogleSources(env),
    ...getPanelServiceSources(env),
  )
  const route = adminRoute.slice(1)
  return [
    {
      headers: [
        { key: 'Content-Security-Policy', value: serialize(pages, https) },
      ],
      source: `/((?!(?:api|${route})(?:/|$)).*)`,
    },
    {
      headers: [
        { key: 'Content-Security-Policy', value: serialize(staff, https) },
      ],
      source: `${adminRoute}/:path*`,
    },
  ]
}

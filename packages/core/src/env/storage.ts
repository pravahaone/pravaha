import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigEntry,
  type ConfigWarning,
} from './report'

/**
 * Where uploads live, read once here for `pravaha()` to declare the adapters
 * and for the boot report to say what is in effect. Three providers:
 *
 * - `local`: the filesystem under each collection's `staticDir`, for
 *   development and the test suite. Wrong for any host whose filesystem
 *   does not persist, which the report says when it can tell.
 * - `s3`: any S3-compatible store; Cloudflare R2 is the documented one. Two
 *   buckets: a public one for what the site serves to everyone, and a
 *   private one for what only its owner may fetch. With `ASSETS_URL` set to
 *   the public bucket's hostname the site's media is served straight from
 *   it; without it, through the application. Private files are always
 *   served through the application's access check, which redirects to a
 *   short-lived signed URL so the bytes leave the bucket directly.
 * - `vercel-blob`: Vercel's own store for the public collections; private
 *   collections stay on disk, which the report warns about.
 */

const PROVIDER_VAR = 'STORAGE_PROVIDER'
const ASSETS_URL_VAR = 'ASSETS_URL'
const S3_ENDPOINT_VAR = 'S3_ENDPOINT'
const S3_REGION_VAR = 'S3_REGION'
const S3_ACCESS_KEY_VAR = 'S3_ACCESS_KEY_ID'
const S3_SECRET_KEY_VAR = 'S3_SECRET_ACCESS_KEY'
const S3_PUBLIC_BUCKET_VAR = 'S3_PUBLIC_BUCKET'
const S3_PRIVATE_BUCKET_VAR = 'S3_PRIVATE_BUCKET'
const S3_PATH_STYLE_VAR = 'S3_FORCE_PATH_STYLE'
const BLOB_TOKEN_VAR = 'BLOB_READ_WRITE_TOKEN'

const KNOWN_VARS = [
  PROVIDER_VAR,
  ASSETS_URL_VAR,
  S3_ENDPOINT_VAR,
  S3_REGION_VAR,
  S3_ACCESS_KEY_VAR,
  S3_SECRET_KEY_VAR,
  S3_PUBLIC_BUCKET_VAR,
  S3_PRIVATE_BUCKET_VAR,
  S3_PATH_STYLE_VAR,
  BLOB_TOKEN_VAR,
] as const

const PROVIDERS = ['local', 's3', 'vercel-blob'] as const
type StorageProvider = (typeof PROVIDERS)[number]

/** How long a signed URL for a private file stays valid, in seconds. */
export const SIGNED_URL_TTL_SECONDS = 5 * 60

/** The S3 provider's settings, as the `S3_*` variables and `ASSETS_URL` give them. */
export type S3Settings = {
  provider: 's3'
  /** The public bucket's hostname, e.g. `https://assets.example.org`; unset serves through the application. */
  assetsUrl?: string
  endpoint: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  publicBucket: string
  /** Unset leaves private collections on disk. */
  privateBucket?: string
  /** Path-style addressing, which MinIO and some proxies need. */
  forcePathStyle: boolean
}

/** Where uploads are kept, as `STORAGE_PROVIDER` and its variables say; `local` where a required one is missing. */
export type StorageSettings =
  | { provider: 'local' }
  | { provider: 'vercel-blob'; token: string }
  | S3Settings

const text = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined

const parseProvider = (
  raw: string | undefined,
): StorageProvider | undefined => {
  const value = raw?.trim().toLowerCase()
  return PROVIDERS.find((provider) => provider === value)
}

const parseUrl = (raw: string | undefined): string | undefined => {
  const value = raw?.trim()
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    return url.origin + url.pathname.replace(/\/$/, '')
  } catch {
    return undefined
  }
}

const parseBoolean = (raw: string | undefined): boolean | undefined => {
  const value = raw?.trim().toLowerCase()
  if (value === 'true' || value === '1') return true
  if (value === 'false' || value === '0') return false
  return undefined
}

/** Whether this process runs where the filesystem does not outlive a deploy. */
const ephemeralFilesystem = (): boolean => Boolean(process.env.VERCEL)

/**
 * Whether an upload kept on this host's disk is refused: on a production
 * site whose filesystem goes with the next deploy, every such file
 * would be lost, so the build or the boot stops instead. A preview, whose
 * uploads go with it anyway, is warned.
 */
export const diskUploadsRefused = (): boolean =>
  ephemeralFilesystem() && process.env.VERCEL_ENV === 'production'

/**
 * The storage settings in effect. A provider whose required variables are
 * missing falls back to `local`, so a misconfigured deploy boots and says so
 * in the report rather than failing on the first upload, except where
 * `diskUploadsRefused` stops it.
 */
export const storageSettings = (): StorageSettings => {
  const provider = parseProvider(process.env[PROVIDER_VAR]) ?? 'local'

  if (provider === 'vercel-blob') {
    const token = text(BLOB_TOKEN_VAR)
    return token ? { provider, token } : { provider: 'local' }
  }

  if (provider === 's3') {
    const endpoint = parseUrl(process.env[S3_ENDPOINT_VAR])
    const accessKeyId = text(S3_ACCESS_KEY_VAR)
    const secretAccessKey = text(S3_SECRET_KEY_VAR)
    const publicBucket = text(S3_PUBLIC_BUCKET_VAR)
    if (!endpoint || !accessKeyId || !secretAccessKey || !publicBucket) {
      return { provider: 'local' }
    }
    return {
      provider,
      accessKeyId,
      assetsUrl: parseUrl(process.env[ASSETS_URL_VAR]),
      endpoint,
      forcePathStyle: parseBoolean(process.env[S3_PATH_STYLE_VAR]) ?? false,
      privateBucket: text(S3_PRIVATE_BUCKET_VAR),
      publicBucket,
      region: text(S3_REGION_VAR) ?? 'auto',
      secretAccessKey,
    }
  }

  return { provider: 'local' }
}

const secretEntry = (envVar: string, name: string): ConfigEntry => ({
  envVar,
  name,
  source: text(envVar) ? 'env' : 'default',
  value: text(envVar) ? '(set)' : '(unset)',
})

export const describeStorage: ConfigDescriber = () => {
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []

  const provider = resolveEntry<StorageProvider>({
    envVar: PROVIDER_VAR,
    fallback: 'local',
    name: 'provider',
    parsed: parseProvider(process.env[PROVIDER_VAR]),
    raw: process.env[PROVIDER_VAR],
  })
  entries.push(provider.entry)
  if (provider.warning) warnings.push(provider.warning)

  const settings = storageSettings()

  if (provider.value === 's3') {
    const endpoint = resolveEntry<string | undefined>({
      envVar: S3_ENDPOINT_VAR,
      fallback: undefined,
      name: 'endpoint',
      parsed: parseUrl(process.env[S3_ENDPOINT_VAR]),
      raw: process.env[S3_ENDPOINT_VAR],
      render: (value) => value ?? '(unset)',
    })
    entries.push(endpoint.entry)
    if (endpoint.warning) warnings.push(endpoint.warning)

    entries.push({
      envVar: S3_REGION_VAR,
      name: 'region',
      source: text(S3_REGION_VAR) ? 'env' : 'default',
      value: text(S3_REGION_VAR) ?? 'auto',
    })
    entries.push(secretEntry(S3_ACCESS_KEY_VAR, 'access key'))
    entries.push(secretEntry(S3_SECRET_KEY_VAR, 'secret key'))
    entries.push({
      envVar: S3_PUBLIC_BUCKET_VAR,
      name: 'public bucket',
      source: text(S3_PUBLIC_BUCKET_VAR) ? 'env' : 'default',
      value: text(S3_PUBLIC_BUCKET_VAR) ?? '(unset)',
    })
    entries.push({
      envVar: S3_PRIVATE_BUCKET_VAR,
      name: 'private bucket',
      source: text(S3_PRIVATE_BUCKET_VAR) ? 'env' : 'default',
      value:
        text(S3_PRIVATE_BUCKET_VAR) ??
        '(unset: private uploads stay on the local disk)',
    })

    const assets = resolveEntry<string | undefined>({
      envVar: ASSETS_URL_VAR,
      fallback: undefined,
      name: 'assets url',
      parsed: parseUrl(process.env[ASSETS_URL_VAR]),
      raw: process.env[ASSETS_URL_VAR],
      render: (value) =>
        value ?? '(unset: media is served through the application)',
    })
    entries.push(assets.entry)
    if (assets.warning) warnings.push(assets.warning)

    const pathStyle = resolveEntry<boolean>({
      envVar: S3_PATH_STYLE_VAR,
      fallback: false,
      name: 'path-style addressing',
      parsed: parseBoolean(process.env[S3_PATH_STYLE_VAR]),
      raw: process.env[S3_PATH_STYLE_VAR],
    })
    entries.push(pathStyle.entry)
    if (pathStyle.warning) warnings.push(pathStyle.warning)

    if (settings.provider !== 's3') {
      warnings.push({
        envVar: PROVIDER_VAR,
        message:
          `${PROVIDER_VAR}=s3 needs ${S3_ENDPOINT_VAR}, ${S3_ACCESS_KEY_VAR}, ` +
          `${S3_SECRET_KEY_VAR} and ${S3_PUBLIC_BUCKET_VAR}; one is missing, so ` +
          'uploads are on the LOCAL DISK until it is set.',
      })
    } else {
      if (!settings.assetsUrl) {
        warnings.push({
          envVar: ASSETS_URL_VAR,
          message:
            'Media is served through the application, so every download costs ' +
            `compute and egress here. Set ${ASSETS_URL_VAR} to the public bucket's ` +
            'hostname to serve it from the bucket.',
        })
      }
      if (!settings.privateBucket) {
        warnings.push({
          envVar: S3_PRIVATE_BUCKET_VAR,
          message:
            'Private uploads (user documents) are on the local disk. Set ' +
            `${S3_PRIVATE_BUCKET_VAR} to keep them in a bucket the application ` +
            'authorizes access to.',
        })
      }
    }
  }

  if (provider.value === 'vercel-blob') {
    entries.push(secretEntry(BLOB_TOKEN_VAR, 'blob token'))
    if (settings.provider !== 'vercel-blob') {
      warnings.push({
        envVar: BLOB_TOKEN_VAR,
        message:
          `${PROVIDER_VAR}=vercel-blob needs ${BLOB_TOKEN_VAR}; it is unset, so ` +
          'uploads are on the LOCAL DISK until it is.',
      })
    } else {
      warnings.push({
        envVar: PROVIDER_VAR,
        message:
          'Vercel Blob holds the public collections only; private uploads ' +
          '(user documents) are on the local disk, which does not persist on ' +
          'Vercel, and a production deployment there refuses to start so.',
      })
    }
  }

  if (settings.provider === 'local' && ephemeralFilesystem()) {
    warnings.push({
      envVar: PROVIDER_VAR,
      message:
        'Uploads are on the local disk of a host whose filesystem does not ' +
        'survive a deploy. Every file uploaded here will be lost. Set ' +
        `${PROVIDER_VAR} to s3 or vercel-blob.`,
    })
  }

  return {
    domain: 'storage',
    entries,
    envPrefix: 'S3_',
    knownEnvVars: KNOWN_VARS,
    warnings,
  }
}

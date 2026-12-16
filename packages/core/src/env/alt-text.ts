import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigEntry,
  type ConfigWarning,
} from './report'

/**
 * The vision model providers that can write alt text for the media library.
 *
 * Unset, alt text is written by hand: the field and its rule are the same,
 * and the plugin disables its Generate button. Set, the named provider is
 * sent a resized copy of each image the panel asks about. That copy carries
 * no EXIF, but it may show people, so the provider belongs on the privacy
 * policy's list of processors.
 *
 * Anthropic and Mistral download the image and send its bytes, so they
 * work in local development and against a private bucket. OpenAI fetches
 * the URL itself, which must be public.
 */
const PROVIDERS = ['anthropic', 'mistral', 'openai'] as const
type AltTextProvider = (typeof PROVIDERS)[number]

export type AltTextSettings =
  | { provider: 'none' }
  | { apiKey: string; model?: string; provider: AltTextProvider }

const PROVIDER_VAR = 'ALT_TEXT_PROVIDER'
const API_KEY_VAR = 'ALT_TEXT_API_KEY'
const MODEL_VAR = 'ALT_TEXT_MODEL'
const ENV_PREFIX = 'ALT_TEXT_'

const text = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined

const parseProvider = (
  raw: string | undefined,
): AltTextProvider | undefined => {
  const value = raw?.trim().toLowerCase()
  return PROVIDERS.find((provider) => provider === value)
}

/**
 * Returns the provider in effect. A named provider without its key falls back
 * to none, so a deploy with a missing secret boots and the report says so,
 * rather than failing on the first image.
 */
export const getAltTextSettings = (): AltTextSettings => {
  const provider = parseProvider(process.env[PROVIDER_VAR])
  const apiKey = text(API_KEY_VAR)
  if (!provider || !apiKey) return { provider: 'none' }
  return { apiKey, model: text(MODEL_VAR), provider }
}

/** This domain's contribution to the boot-time effective-config report. */
export const describeAltText: ConfigDescriber = () => {
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []

  const provider = resolveEntry<AltTextProvider | 'none'>({
    envVar: PROVIDER_VAR,
    fallback: 'none',
    name: 'provider',
    parsed: parseProvider(process.env[PROVIDER_VAR]),
    raw: process.env[PROVIDER_VAR],
    render: (value) =>
      value === 'none' ? 'none (alt text is written by hand)' : value,
  })
  entries.push(provider.entry)
  if (provider.warning) warnings.push(provider.warning)

  entries.push({
    envVar: API_KEY_VAR,
    name: 'api key',
    source: text(API_KEY_VAR) ? 'env' : 'default',
    value: text(API_KEY_VAR) ? '(set)' : '(unset)',
  })
  entries.push({
    envVar: MODEL_VAR,
    name: 'model',
    source: text(MODEL_VAR) ? 'env' : 'default',
    value: text(MODEL_VAR) ?? "(the provider's default)",
  })

  if (provider.value !== 'none' && !text(API_KEY_VAR)) {
    warnings.push({
      envVar: API_KEY_VAR,
      message: `${PROVIDER_VAR}=${provider.value} needs ${API_KEY_VAR}; alt text is written by hand until it is set`,
    })
  }

  return {
    domain: 'alt text',
    entries,
    envPrefix: ENV_PREFIX,
    knownEnvVars: [PROVIDER_VAR, API_KEY_VAR, MODEL_VAR],
    warnings,
  }
}

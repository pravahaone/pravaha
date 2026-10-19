import type { ResolvedTranslateOptions } from '@pravahaone/payload-translate'

import type { ConfigDescriber, ConfigDomain, ConfigEntry } from './report'

/**
 * The variables a Pravaha site keeps its Google Cloud Translation
 * keys in, which its `payload.config.ts` builds the adapter from and the
 * boot report names.
 */
const GOOGLE_TRANSLATE_CREDENTIALS_VAR = 'GOOGLE_TRANSLATE_CREDENTIALS_JSON'
const GOOGLE_TRANSLATE_PROJECT_VAR = 'GOOGLE_TRANSLATE_PROJECT_ID'

/**
 * The translation domain of the boot-time report: which vendor answers,
 * or that none does, and how many collections and globals are kept in
 * sync, never the material.
 */
export const describeTranslate =
  ({
    collections,
    globals,
    provider,
  }: ResolvedTranslateOptions): ConfigDescriber =>
  (): ConfigDomain => {
    const entries: ConfigEntry[] = [
      {
        envVar: GOOGLE_TRANSLATE_PROJECT_VAR,
        name: 'provider',
        source: provider ? 'env' : 'default',
        value: provider
          ? provider.name
          : '(none: locales are kept in sync, nothing is translated)',
      },
      {
        name: 'translatable',
        source: 'default',
        value: `${Object.keys(collections).length} collection(s), ${Object.keys(globals).length} global(s)`,
      },
    ]
    return {
      domain: 'translation',
      entries,
      envPrefix: 'GOOGLE_TRANSLATE_',
      knownEnvVars: [
        GOOGLE_TRANSLATE_CREDENTIALS_VAR,
        GOOGLE_TRANSLATE_PROJECT_VAR,
      ],
      warnings: [],
    }
  }

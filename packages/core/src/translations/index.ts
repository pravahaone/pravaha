import type {
  NestedKeysStripped,
  SupportedLanguages,
} from '@payloadcms/translations'

import { en } from './languages/en'
import { es } from './languages/es'
import type { PluginDefaultTranslationsObject } from './types'

/**
 * The `core` namespace by Payload's language code, as Payload's plugins
 * keep theirs. `pravaha()` merges it for the languages the config enables.
 * Another language is its file in `languages/` and its line here.
 */
export const translations = {
  en,
  es,
} satisfies SupportedLanguages<PluginDefaultTranslationsObject>

/** The namespace's strings, for an admin component's `useTranslation`. */
export type CoreTranslations = PluginDefaultTranslationsObject

/** A key of the namespace as `t()` takes it: `core:…`. */
export type CoreTranslationKeys = NestedKeysStripped<CoreTranslations>

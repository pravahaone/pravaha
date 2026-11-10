/*
 * The root entry stays free of Payload: `pravaha.config.ts` imports
 * `defineConfig` from here and is read by client components too. Server-side
 * composition lives under `@pravahaone/core/plugin`.
 */
export {
  AUTO_LOCALE,
  defineConfig,
  isLocaleCode,
  localeLabelOf,
  PLATFORM_LOCALES,
  swapLocaleInPath,
  type PravahaConfig,
  type LocaleOf,
  type PravahaConfigInput,
  type SiteLocale,
} from './config'
export { MEDIA_SLUG, META_SLUG, USERS_SLUG } from './slugs'
// From the file, not the directory: `./users` holds server code.

/**
 * The deployment configuration (`defineConfig`), its locale helpers and the
 * core slugs. Nothing here imports Payload: `pravaha.config.ts` imports
 * `defineConfig` from here and is read by client components too. The
 * Payload plugin is in `@pravahaone/core/plugin`.
 *
 * @packageDocumentation
 */
export {
  AUTO_LOCALE,
  defineConfig,
  isLocaleCode,
  getLocaleLabel,
  swapLocaleInPath,
  type PravahaConfig,
  type ConfigLocale,
  type PravahaConfigInput,
  type SiteLocale,
} from './config'
// From the slugs file, not the `./users` directory, which holds server code.
export { MEDIA_SLUG, SITE_IDENTITY_SLUG, USERS_SLUG } from './slugs'

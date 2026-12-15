import type { ConfigLocale, SiteLocale } from '@pravahaone/core'

import config from '@/pravaha.config'

/**
 * The locale codes this site authors content in, in display order, as
 * `pravaha.config.ts` names them.
 */
export const locales: readonly Locale[] = config.site.locales.map(
  (locale) => locale.code,
)

export type Locale = ConfigLocale<typeof config>

/**
 * The default locale, whose value Payload serves for a field not yet
 * translated into the visitor's (`fallback: true`).
 */
export const defaultLocale: Locale = config.site.defaultLocale

/** Each language's own name, for the locale switcher. */
export const localeLabels = Object.fromEntries(
  config.site.locales.map((locale) => [locale.code, locale.label]),
) as Record<Locale, string>

/** Returns a locale's badge for a narrow switcher, or its code in capitals. */
const getLocaleBadge = (locale: SiteLocale): string =>
  locale.badge ?? locale.code.toUpperCase()

export const localeBadges = Object.fromEntries(
  config.site.locales.map((locale) => [locale.code, getLocaleBadge(locale)]),
) as Record<Locale, string>

function isLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' && (locales as readonly string[]).includes(value)
  )
}

/**
 * Returns the locale a route's `[locale]` segment names, or the default where
 * it names none of the site's.
 */
export const parseLocale = (segment: unknown): Locale =>
  isLocale(segment) ? segment : defaultLocale

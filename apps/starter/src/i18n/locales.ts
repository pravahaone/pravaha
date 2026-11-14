import type { LocaleOf, SiteLocale } from '@pravahaone/core'

// Single source of truth for the site's supported locales, shared between
// payload.config.ts (content localization) and the Next.js routing layer
// (proxy.ts, the [locale] route segment, sitemap generation, etc).
//
// The default locale is the fallback: if a document hasn't been translated
// into the visitor's locale yet, Payload's localization `fallback: true`
// behavior serves the default locale's value instead of a blank field. The
// locales are the site's own, named in `pravaha.config.ts`.
import config from '@/pravaha.config'

/** The locale codes this site authors content in, in display order. */
export const locales: readonly Locale[] = config.site.locales.map(
  (locale) => locale.code,
)

export type Locale = LocaleOf<typeof config>

export const defaultLocale: Locale = config.site.defaultLocale

/** Each language's own name, for the locale switcher. */
export const localeLabels = Object.fromEntries(
  config.site.locales.map((locale) => [locale.code, locale.label]),
) as Record<Locale, string>

/** Compact badges for narrow switchers; falls back to the upper-cased code. */
const badgeOf = (locale: SiteLocale): string =>
  locale.badge ?? locale.code.toUpperCase()

export const localeBadges = Object.fromEntries(
  config.site.locales.map((locale) => [locale.code, badgeOf(locale)]),
) as Record<Locale, string>

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' && (locales as readonly string[]).includes(value)
  )
}

/** The locale a route's `[locale]` segment names, or the default where it names none of the site's. */
export const localeOf = (segment: unknown): Locale =>
  isLocale(segment) ? segment : defaultLocale

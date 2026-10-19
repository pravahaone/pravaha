import platformLocales from '../../platform-locales.json'
import type { SiteLocale } from './define'

/** The stored value meaning "follow the browser", never a real locale code. */
export const AUTO_LOCALE = 'auto'

/** Whether `value` is one of the site's locale codes. */
export const isLocaleCode = (
  locales: readonly SiteLocale[],
  value: unknown,
): value is string =>
  typeof value === 'string' && locales.some((locale) => locale.code === value)

/** The locale's own name, or the code itself when it is not a site locale. */
export const localeLabelOf = (
  locales: readonly SiteLocale[],
  code: string,
): string => locales.find((locale) => locale.code === code)?.label ?? code

/**
 * The same path under another locale prefix. Every frontend route is
 * locale-prefixed, so a path without a prefix gets one.
 */
export const swapLocaleInPath = (
  locales: readonly SiteLocale[],
  pathname: string,
  locale: string,
): string => {
  const segments = pathname.split('/')

  if (isLocaleCode(locales, segments[1])) {
    segments[1] = locale
    return segments.join('/') || `/${locale}`
  }

  return `/${locale}${pathname === '/' ? '' : pathname}`
}

/**
 * The locales the platform ships strings for, English first. A site
 * picks its subset in `pravaha.config.ts`; a locale outside this set falls
 * back to English until the site supplies its own strings. The set is
 * data rather than code so that `check:locales` reads the same list.
 */
export const PLATFORM_LOCALES: readonly string[] = platformLocales.locales

import type { SiteLocale } from './define'

/** The stored value meaning "follow the browser", never a real locale code. */
export const AUTO_LOCALE = 'auto'

/** Returns whether `value` is one of the site's locale codes. */
export const isLocaleCode = (
  locales: readonly SiteLocale[],
  value: unknown,
): value is string =>
  typeof value === 'string' && locales.some((locale) => locale.code === value)

/**
 * Returns the locale's own name, or the code itself when it is not a site
 * locale.
 */
export const getLocaleLabel = (
  locales: readonly SiteLocale[],
  code: string,
): string => locales.find((locale) => locale.code === code)?.label ?? code

/**
 * Returns the same path under another locale prefix. Every frontend route is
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

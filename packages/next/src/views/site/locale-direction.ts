import type { SanitizedConfig } from 'payload'

/**
 * Returns the writing direction of one of the site's languages: `rtl` where
 * Payload's localization marks the locale `rtl`, `ltr` for every other and
 * on a site with no localization.
 */
export const getLocaleDirection = (
  config: Pick<SanitizedConfig, 'localization'>,
  locale: string,
): 'ltr' | 'rtl' =>
  config.localization &&
  config.localization.locales.some(
    (entry) => entry.code === locale && entry.rtl === true,
  )
    ? 'rtl'
    : 'ltr'

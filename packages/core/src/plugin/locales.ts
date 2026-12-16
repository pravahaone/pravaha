import type { BasePayload } from 'payload'

/** Returns the site's locale codes, from the Payload config. */
export const getSiteLocaleCodes = (payload: BasePayload): readonly string[] =>
  payload.config.localization ? payload.config.localization.localeCodes : ['en']

/** Returns the site's default locale, from the Payload config. */
export const getDefaultLocale = (payload: BasePayload): string =>
  payload.config.localization ? payload.config.localization.defaultLocale : 'en'

/** Returns whether `code` is one of the site's locales. */
export const isSiteLocale = (
  payload: BasePayload,
  code: unknown,
): code is string =>
  typeof code === 'string' && getSiteLocaleCodes(payload).includes(code)

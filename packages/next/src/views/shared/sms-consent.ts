import type { SanitizedConfig } from 'payload'

import type { SmsConsentWords } from '@pravahaone/next/profile'
import { getProfileOptions } from '@pravahaone/payload-profile/options'

/**
 * The words of the site's consent box for texts, for a page in `locale`:
 * those of that language, else of the site's default language, else none.
 */
export const getSmsConsentWords = (
  config: SanitizedConfig,
  locale: string,
): SmsConsentWords | undefined => {
  const words = getProfileOptions(config).sms.consent?.words ?? {}
  const from = [
    locale,
    config.localization ? config.localization.defaultLocale : undefined,
  ].find((code) => code !== undefined && Object.hasOwn(words, code))
  return from ? { locale: from, words: words[from]! } : undefined
}

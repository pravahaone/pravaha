import type { BasePayload, TypedLocale } from 'payload'

import { resolveMailTheme, type MailTheme } from '@pravahaone/theme'

import type { PravahaConfig } from '../config'
import { META_SLUG } from '../slugs'

/**
 * Returns the site as the messaging module takes it: the name from the `meta`
 * global, read at send time in the message's locale so an editor's rename
 * reaches the next message; the contact address the site's configuration
 * names (`site.contactEmail`); and the look the site's theme gives mail at
 * the moment it is sent, a seasonal palette included.
 */
export const mailSite = (
  config: PravahaConfig,
): {
  identity: (
    payload: BasePayload,
    locale: string | undefined,
  ) => Promise<{ address?: null | string; name?: null | string }>
  theme: (now: Date) => MailTheme
} => ({
  identity: async (payload, locale) => {
    const meta = (await payload.findGlobal({
      slug: META_SLUG,
      depth: 0,
      locale: locale as TypedLocale | undefined,
      overrideAccess: true,
    })) as { siteName?: null | string }
    return { address: config.site.contactEmail, name: meta.siteName }
  },
  theme: (now) => resolveMailTheme(config.theme, now),
})

import {
  isolateObjectProperty,
  type BasePayload,
  type PayloadRequest,
  type TypedLocale,
} from 'payload'

import { resolveMailTheme, type MailTheme } from '@pravahaone/theme'

import type { PravahaConfig } from '../config'
import { SITE_IDENTITY_SLUG } from '../slugs'

/**
 * Returns the site as the messaging module takes it: the name from the
 * `site-identity` global, read at send time in the message's locale so an
 * editor's rename reaches the next message, inside the sending request's
 * transaction where there is one; the contact address the site's configuration
 * names (`site.contactEmail`); and the look the site's theme gives mail at
 * the moment it is sent, a seasonal palette included.
 */
export const mailSite = (
  config: PravahaConfig,
): {
  identity: (
    payload: BasePayload,
    locale: string | undefined,
    req?: PayloadRequest,
  ) => Promise<{ address?: null | string; name?: null | string }>
  theme: (now: Date) => MailTheme
} => ({
  identity: async (payload, locale, req) => {
    const siteIdentity = (await payload.findGlobal({
      slug: SITE_IDENTITY_SLUG,
      depth: 0,
      locale: locale as TypedLocale | undefined,
      overrideAccess: true,
      req: req && isolateObjectProperty(req, ['fallbackLocale', 'locale']),
    })) as { siteName?: null | string }
    return { address: config.site.contactEmail, name: siteIdentity.siteName }
  },
  theme: (now) => resolveMailTheme(config.theme, now),
})

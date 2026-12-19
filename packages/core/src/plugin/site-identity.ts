import type { Payload, TypedLocale } from 'payload'

import type { SiteIdentity } from '@pravahaone/payload-content/registration'

import { SITE_IDENTITY_SLUG } from '../slugs'

/**
 * Returns the site's identity in `locale` as the content module's titles,
 * descriptions and share images fall back to it, for its `site.identity`: the
 * `site-identity` global's name and tagline, and its default share image with its
 * sizes. Read as a visitor reads it, the default language standing in for
 * a field not yet written in `locale`.
 */
export const getSiteIdentity = async (
  payload: Payload,
  locale: string,
): Promise<SiteIdentity> => {
  const siteIdentity = (await payload.findGlobal({
    slug: SITE_IDENTITY_SLUG,
    depth: 1,
    locale: locale as TypedLocale,
    overrideAccess: false,
  })) as {
    defaultOgImage?: SiteIdentity['image']
    siteDescription?: null | string
    siteName?: null | string
  }
  return {
    description: siteIdentity.siteDescription,
    image: siteIdentity.defaultOgImage,
    name: siteIdentity.siteName,
  }
}

import type { Payload, TypedLocale } from 'payload'

import type { SiteIdentity } from '@pravahaone/payload-content/registration'

import { META_SLUG } from '../slugs'

/**
 * Returns the site's identity in `locale` as the content module's titles,
 * descriptions and share images fall back to it, for its `site.identity`: the
 * `meta` global's name and tagline, and its default share image with its
 * sizes. Read as a visitor reads it, the default language standing in for
 * a field not yet written in `locale`.
 */
export const getSiteIdentity = async (
  payload: Payload,
  locale: string,
): Promise<SiteIdentity> => {
  const meta = (await payload.findGlobal({
    slug: META_SLUG,
    depth: 1,
    locale: locale as TypedLocale,
    overrideAccess: false,
  })) as {
    defaultOgImage?: SiteIdentity['image']
    siteDescription?: null | string
    siteName?: null | string
  }
  return {
    description: meta.siteDescription,
    image: meta.defaultOgImage,
    name: meta.siteName,
  }
}

import type { GlobalConfig } from 'payload'

import { anyone, can, SITE_IDENTITY_CAPABILITY } from '../access'
import { MEDIA_SLUG, SITE_IDENTITY_SLUG } from '../slugs'
import { createTranslatedLabel } from '../translations/labels'

/**
 * Returns the `site-identity` global: the site's name, description, social
 * handle and default share image, edited in the admin panel rather than set
 * as environment variables. It is the identity of the site, not of an
 * account.
 *
 * No part of a page draws this global by itself. Page titles, the share
 * card, the header, the footer, the sign-in layout and mail read their
 * values from it.
 *
 * `siteName` and `siteNameShort` are localized but never machine-translated,
 * since an organization's name is a proper noun, so they fall back to the
 * default locale until someone types one for a locale. `siteDescription` is
 * translated like other content. The image is kept per locale and falls back
 * to the default locale's; the handle is the same in every locale. The contact
 * address is `site.contactEmail`.
 */
export const createSiteIdentityGlobal = (): GlobalConfig => ({
  slug: SITE_IDENTITY_SLUG,
  access: {
    read: anyone,
    // Site identity drives every page's metadata and the outgoing email "from"
    // name; an unspecified `update` would default to any authenticated user.
    update: can(SITE_IDENTITY_CAPABILITY),
    // Its earlier versions are read by whoever may change it, never by
    // everyone who reads it.
    readVersions: can(SITE_IDENTITY_CAPABILITY),
  },
  fields: [
    {
      name: 'siteName',
      type: 'text',
      localized: true,
      required: true,
      // A proper noun: rendered in another locale by hand, never by the job.
      custom: { translate: false },
      admin: {
        description: createTranslatedLabel(
          'core:siteIdentity.siteNameDescription',
        ),
      },
    },
    {
      name: 'siteNameShort',
      type: 'text',
      localized: true,
      custom: { translate: false },
      admin: {
        description: createTranslatedLabel(
          'core:siteIdentity.siteNameShortDescription',
        ),
      },
    },
    {
      name: 'siteDescription',
      type: 'textarea',
      localized: true,
      admin: {
        description: createTranslatedLabel(
          'core:siteIdentity.siteDescriptionDescription',
        ),
      },
    },
    {
      name: 'siteTwitterHandle',
      type: 'text',
      admin: {
        description: createTranslatedLabel(
          'core:siteIdentity.siteTwitterHandleDescription',
        ),
      },
    },
    {
      name: 'defaultOgImage',
      type: 'upload',
      localized: true,
      relationTo: MEDIA_SLUG,
      admin: {
        description: createTranslatedLabel(
          'core:siteIdentity.defaultOgImageDescription',
        ),
      },
    },
  ],
  // Each save is kept as a version, the last fifty, and any can be restored.
  versions: { drafts: false, max: 50 },
})

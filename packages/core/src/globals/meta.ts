import type { GlobalConfig } from 'payload'

import { anyone, can, SITE_IDENTITY_CAPABILITY } from '../access'
import { MEDIA_SLUG, META_SLUG } from '../slugs'
import { tr } from '../translations/labels'

/**
 * Site identity, edited in the admin panel rather than baked into the build
 * as environment variables: the only global that holds organization display
 * content. Infrastructure configuration stays in the environment.
 *
 * `siteName` and `siteNameShort` are localized but never machine-translated
 * (an organization's name is a proper noun), so they fall back to the default
 * locale until someone types a locale-specific override. `siteDescription` is
 * a tagline and is translated like ordinary content. The handle, the address
 * and the image are the same in every locale.
 */
export const meta = (): GlobalConfig => ({
  slug: META_SLUG,
  access: {
    read: anyone,
    // Site identity drives every page's metadata and the outgoing email "from"
    // name; an unspecified `update` would default to any authenticated user.
    update: can(SITE_IDENTITY_CAPABILITY),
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
        description: tr('core:meta.siteNameDescription'),
      },
    },
    {
      name: 'siteNameShort',
      type: 'text',
      localized: true,
      custom: { translate: false },
      admin: {
        description: tr('core:meta.siteNameShortDescription'),
      },
    },
    {
      name: 'siteDescription',
      type: 'textarea',
      localized: true,
      admin: {
        description: tr('core:meta.siteDescriptionDescription'),
      },
    },
    {
      name: 'siteTwitterHandle',
      type: 'text',
      admin: {
        description: tr('core:meta.siteTwitterHandleDescription'),
      },
    },
    {
      name: 'contactEmail',
      type: 'email',
      admin: {
        description: tr('core:meta.contactEmailDescription'),
      },
    },
    {
      name: 'defaultOgImage',
      type: 'upload',
      relationTo: MEDIA_SLUG,
      admin: {
        description: tr('core:meta.defaultOgImageDescription'),
      },
    },
  ],
  versions: false,
})

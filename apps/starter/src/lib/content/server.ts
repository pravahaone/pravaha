import { contentServer } from '@pravahaone/payload-content/server'

import { payloadOf } from '@/lib/payload'

/**
 * The content module's cached reads for the header and footer, bound to this
 * site's Payload.
 */
export const { getCachedGlobal, getCachedHeader, getCachedLegalDocuments } =
  contentServer(() => payloadOf())

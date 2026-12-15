import { createContentServer } from '@pravahaone/payload-content/server'

import { loadPayload } from '@/lib/payload'

/**
 * The content module's cached reads for the header and footer, bound to this
 * site's Payload.
 */
export const { getCachedGlobal, getCachedHeader, getCachedLegalDocuments } =
  createContentServer(() => loadPayload())

import { createLocationServer } from '@pravahaone/payload-location/server'

import { loadPayload } from '@/lib/payload'

/** The location module's reads, bound to this site's Payload. */
export const { getCachedLocations } = createLocationServer(() => loadPayload())

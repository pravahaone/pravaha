import { locationServer } from '@pravahaone/payload-location/server'

import { payloadOf } from '@/lib/payload'

/** The location module's reads, bound to this site's Payload. */
export const { getCachedLocations } = locationServer(() => payloadOf())

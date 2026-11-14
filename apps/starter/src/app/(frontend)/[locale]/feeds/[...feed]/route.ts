import config from '@payload-config'

import { contentFeed } from '@pravahaone/next/views/content'

/**
 * Ten minutes, in seconds: a feed lists what the site published, and ten
 * minutes stale is current enough.
 */
export const revalidate = 600

export const GET = contentFeed(config)

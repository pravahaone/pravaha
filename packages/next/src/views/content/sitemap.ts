import type { MetadataRoute } from 'next'
import { unstable_cache } from 'next/cache'

import { SITEMAP_TAG } from '@pravahaone/payload-content/lib'

import type { ConfigArg } from '../shared/args'
import { getContentServer } from '../shared/site'

/**
 * Returns the site's `sitemap.ts`: every published document of every
 * collection with a path, in the languages it is written in, each entry
 * naming the set. Rebuilt at most once an hour, and when the content module
 * revalidates its tag.
 */
export const createSitemapRoute = (
  config: ConfigArg,
): (() => Promise<MetadataRoute.Sitemap>) =>
  unstable_cache(async () => getContentServer(config).sitemap(), ['sitemap'], {
    revalidate: 3600,
    tags: [SITEMAP_TAG],
  })

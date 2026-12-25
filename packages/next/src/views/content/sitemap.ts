import type { MetadataRoute } from 'next'
import { unstable_cache } from 'next/cache'
import { notFound } from 'next/navigation'

import { getSiteUrl, shouldRefuseSearchEngines } from '@pravahaone/core/env'
import { SITEMAP_TAG } from '@pravahaone/payload-content/lib'

import type { ConfigArg } from '../shared/args'
import { getContentServer, loadPayload } from '../shared/site'

/**
 * Returns the site's `sitemap.ts`: every published document of every
 * collection with a path, in the languages it is written in, each entry
 * naming the set. Rebuilt at most once an hour, and when the content module
 * revalidates its tag. The cache entry is keyed by the site's address, which
 * every entry of the sitemap holds: after the address changes, no entry
 * written under the old one is read. A 404 where the deployment refuses
 * search engines.
 */
export const createSitemapRoute =
  (config: ConfigArg): (() => Promise<MetadataRoute.Sitemap>) =>
  async () =>
    shouldRefuseSearchEngines()
      ? notFound()
      : unstable_cache(
          async () => getContentServer(config).sitemap(),
          ['sitemap', getSiteUrl(await loadPayload(config))],
          { revalidate: 3600, tags: [SITEMAP_TAG] },
        )()

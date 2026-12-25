import type { MetadataRoute } from 'next'

import { shouldRefuseSearchEngines } from '@pravahaone/core/env'
import { TRAINING_CRAWLERS } from '@pravahaone/payload-content/lib'

import type { ConfigArg } from '../shared/args'
import { getContentServer, loadPravahaConfig } from '../shared/site'

/**
 * Returns the site's `robots.ts`: every crawler is welcome, search and AI
 * answers alike; those that gather training data are refused only where
 * `site.crawlers.refuseTraining` says so. The admin panel is not named: a
 * `disallow` would publish its path to every scanner that reads the file,
 * and Payload already marks the panel's pages `noindex, nofollow`. A
 * deployment that refuses search engines disallows every path to every
 * crawler and names no sitemap.
 */
export const createRobotsRoute =
  (config: ConfigArg) => async (): Promise<MetadataRoute.Robots> => {
    if (shouldRefuseSearchEngines()) {
      return { rules: [{ disallow: '/', userAgent: '*' }] }
    }
    const { site } = await loadPravahaConfig(config)
    const origin = (await config).serverURL
    return {
      host: origin,
      rules: [
        { allow: '/', userAgent: '*' },
        ...(site.crawlers.refuseTraining
          ? [{ disallow: '/', userAgent: [...TRAINING_CRAWLERS] }]
          : []),
      ],
      sitemap: `${origin}/sitemap.xml`,
    }
  }

/**
 * The manifest's background and theme color, which a browser reads as written.
 */
const MANIFEST_COLOR = '#fff' // color: a browser reads the manifest's colors as literals, never a token

/**
 * Returns the site's `manifest.ts`, in the default language: the name,
 * short name and tagline from the `site-identity` global, read through its tag-cached
 * read so a save in the panel shows here as it does on the pages. The
 * icons are the site's own files at the root.
 */
export const createManifestRoute =
  (config: ConfigArg) => async (): Promise<MetadataRoute.Manifest> => {
    const { site } = await loadPravahaConfig(config)
    const content = getContentServer(config)
    const [siteIdentity, siteName] = await Promise.all([
      content
        .getCachedGlobal('site-identity', site.defaultLocale)()
        .catch(() => null),
      content.siteNameOf(site.defaultLocale),
    ])
    return {
      background_color: MANIFEST_COLOR,
      description: siteIdentity?.siteDescription || siteName,
      display: 'standalone',
      icons: [
        { sizes: '192x192', src: '/icon1.png', type: 'image/png' },
        { sizes: '512x512', src: '/icon2.png', type: 'image/png' },
        {
          purpose: 'maskable',
          sizes: '512x512',
          src: '/icon3.png',
          type: 'image/png',
        },
      ],
      name: siteName,
      short_name: siteIdentity?.siteNameShort || siteName,
      start_url: '/',
      theme_color: MANIFEST_COLOR,
    }
  }

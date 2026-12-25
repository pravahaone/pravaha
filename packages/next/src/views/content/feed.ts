import { getTranslations } from 'next-intl/server'

import { buildFeedPath } from '@pravahaone/payload-content/server'

import type { ConfigArg } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import { getContentServer, requireLocale } from '../shared/site'

/**
 * Returns the `GET` of `[locale]/feeds/[...feed]`, RSS for what the site
 * publishes: `/feeds/posts`, a kind's segment (`/feeds/articles`),
 * `/feeds/tags/<slug>` (the tag and every tag beneath it),
 * `/feeds/locations/<slug>` and a section's own (`/feeds/publications`),
 * one per language. Every feed is a listing read as a visitor, so a
 * document with restricted access is never in one.
 */
export const createFeedRoute =
  (config: ConfigArg) =>
  async (
    _request: Request,
    { params }: { params: Promise<{ feed: string[]; locale: string }> },
  ): Promise<Response> => {
    const { feed: segments, locale: raw } = await getRouteParams(params)
    const locale = await requireLocale(config, raw)
    const content = getContentServer(config)
    const feed = await content.resolveFeed(segments, locale)
    if (!feed) return new Response('Not found', { status: 404 })

    const [t, tAll, site] = await Promise.all([
      getTranslations({ locale, namespace: 'content' }),
      getTranslations({ locale }),
      content.siteNameOf(locale),
    ])
    const subject = !feed.subject
      ? ''
      : feed.key === 'kind'
        ? t(feed.subject as never)
        : feed.key === 'section'
          ? tAll(feed.subject as never)
          : feed.subject

    return content.feedResponse({
      description: t('feeds.description', { site }),
      feed,
      locale,
      path: buildFeedPath(locale, ...segments),
      title: t(`feeds.${feed.key}` as never, { site, subject } as never),
    })
  }

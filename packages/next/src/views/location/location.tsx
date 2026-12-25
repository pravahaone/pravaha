import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { LivePreviewListener } from '@pravahaone/next/content'
import { LocationDetail } from '@pravahaone/next/location'
import { buildFeedPath, getImageURL } from '@pravahaone/payload-content/server'
import { buildLocationPath } from '@pravahaone/payload-location'
import { createLocationServer } from '@pravahaone/payload-location/server'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getIndexedRobots } from '../shared/robots'
import { getRouteParams } from '../shared/route-params'
import {
  bindModuleServer,
  getContentServer,
  requireLocale,
  generateLocaleParams,
  loadPayload,
} from '../shared/site'

type LocationArgs = ViewArgs<{ locale: string; slug?: string }>

const getLocationServer = (config: ConfigArg) =>
  bindModuleServer(config, createLocationServer)

/** Reads a location once per request, for its page and its metadata. */
const getCachedLocation = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    getLocationServer(config).getLocationBySlug({ locale, slug }),
)

/**
 * Returns every active location in every language: an inactive location
 * has no page, so its URL is a 404, not a page that says so.
 */
export const generateLocationParams = async (config: ConfigArg) => {
  const [locales, slugs] = await Promise.all([
    generateLocaleParams(config),
    getLocationServer(config).getActiveLocationSlugs(),
  ])
  return locales.flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/**
 * A location's landing page, with the panel's preview refreshed on every save.
 */
export async function LocationPage({ config, params }: LocationArgs) {
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const location = await getCachedLocation(config, slug, locale)
  if (!location) notFound()

  const [related, { isEnabled: draft }, payload] = await Promise.all([
    getLocationServer(config).getRelatedDocuments(location, locale),
    draftMode(),
    loadPayload(config),
  ])
  const heroImage =
    location.heroImage && typeof location.heroImage === 'object'
      ? location.heroImage
      : null

  return (
    <>
      {draft && <LivePreviewListener />}
      <LocationDetail
        imageUrl={getImageURL(payload, heroImage)}
        locale={locale}
        location={location}
        pageUrl={`${payload.config.serverURL}${buildLocationPath(locale, slug)}`}
        related={related}
      />
    </>
  )
}

/**
 * Returns a location's metadata: its name is the title, as the generated
 * card carries it, and the posts that name it are a feed beside the site's
 * main one, since a page's `alternates` replaces the layout's.
 */
export async function generateLocationMetadata({
  config,
  params,
}: LocationArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const location = await getCachedLocation(config, slug, locale)
  if (!location) return {}

  const content = getContentServer(config)
  const [t, site, meta] = await Promise.all([
    getTranslations({ locale, namespace: 'content' }),
    content.siteNameOf(locale),
    content.generateMeta({
      collection: 'locations',
      doc: { ...location, meta: { title: location.name } } as never,
      locale,
    }),
  ])

  return {
    ...meta,
    alternates: {
      ...meta.alternates,
      types: {
        'application/rss+xml': [
          {
            title: t('feeds.posts', { site }),
            url: buildFeedPath(locale, 'posts'),
          },
          {
            title: t('feeds.location', { site, subject: location.name }),
            url: buildFeedPath(locale, 'locations', slug),
          },
        ],
      },
    },
    robots: getIndexedRobots(),
  }
}

/**
 * Returns the "Save to Contacts" route's `GET`, a location as a `.vcf`
 * download, as `@payloadcms/next/routes` hands a route file its handlers.
 */
export const createLocationVCardRoute =
  (config: ConfigArg) =>
  async (
    _request: Request,
    { params }: { params: Promise<{ locale: string; slug: string }> },
  ): Promise<Response> => {
    const { locale: raw, slug } = await getRouteParams(params)
    const locale = await requireLocale(config, raw)
    const origin = (await config).serverURL
    return getLocationServer(config).vCardResponse({
      locale,
      pageUrl: `${origin}${buildLocationPath(locale, slug)}`,
      slug,
    })
  }

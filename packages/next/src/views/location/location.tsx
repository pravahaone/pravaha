import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { LivePreviewListener } from '@pravahaone/next/content'
import { LocationDetail } from '@pravahaone/next/location'
import { feedPath, getImageURL } from '@pravahaone/payload-content/server'
import { locationPath } from '@pravahaone/payload-location'
import { locationServer } from '@pravahaone/payload-location/server'

import type { ConfigArg, ViewArgs } from '../shared/args'
import {
  bound,
  contentOf,
  localeIn,
  localeParams,
  payloadOf,
} from '../shared/site'

type LocationArgs = ViewArgs<{ locale: string; slug?: string }>

const locationsOf = (config: ConfigArg) => bound(config, locationServer)

/** One read per request for the location's page and its metadata. */
const locationOf = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    locationsOf(config).getLocationBySlug({ locale, slug }),
)

/**
 * Every active location in every language: an inactive location has no
 * page, so its URL is a 404, not a page that says so.
 */
export const locationParams = async (config: ConfigArg) => {
  const [locales, slugs] = await Promise.all([
    localeParams(config),
    locationsOf(config).getActiveLocationSlugs(),
  ])
  return locales.flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/** A location's landing page, with the panel's preview refreshed on every save. */
export async function LocationPage({ config, params }: LocationArgs) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const location = await locationOf(config, slug, locale)
  if (!location) notFound()

  const [related, { isEnabled: draft }, payload] = await Promise.all([
    locationsOf(config).getRelatedDocuments(location, locale),
    draftMode(),
    payloadOf(config),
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
        pageUrl={`${payload.config.serverURL}${locationPath(locale, slug)}`}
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
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const location = await locationOf(config, slug, locale)
  if (!location) return {}

  const content = contentOf(config)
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
          { title: t('feeds.posts', { site }), url: feedPath(locale, 'posts') },
          {
            title: t('feeds.location', { site, subject: location.name }),
            url: feedPath(locale, 'locations', slug),
          },
        ],
      },
    },
    robots: { follow: true, index: true },
  }
}

/**
 * Returns the "Save to Contacts" route's `GET`, a location as a `.vcf`
 * download, as `@payloadcms/next/routes` hands a route file its handlers.
 */
export const locationVCard =
  (config: ConfigArg) =>
  async (
    _request: Request,
    { params }: { params: Promise<{ locale: string; slug: string }> },
  ): Promise<Response> => {
    const { locale: raw, slug } = await params
    const locale = await localeIn(config, raw)
    const origin = (await config).serverURL
    return locationsOf(config).vCardResponse({
      locale,
      pageUrl: `${origin}${locationPath(locale, slug)}`,
      slug,
    })
  }

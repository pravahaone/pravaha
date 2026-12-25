import { cache } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { RichText } from '@pravahaone/next/content'
import { SeriesParts } from '@pravahaone/next/publication'
import { getPublicationOptions } from '@pravahaone/payload-publication'
import {
  buildPublicationPath,
  SERIES_SEGMENT,
} from '@pravahaone/payload-publication/lib'
import {
  resolvePublicationLinks,
  getSeries,
  getSeriesParts,
} from '@pravahaone/payload-publication/server'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import { getContentServer, requireLocale, getReader } from '../shared/site'

type SeriesArgs = ViewArgs<{ locale: string; slug: string }>

/** Reads a series once per request, for its page and its metadata. */
const getCachedSeries = cache(
  async (config: ConfigArg, locale: string, slug: string) => {
    const reader = await getReader(config, locale)
    const series = await getSeries(reader, slug)
    return series ? { reader, series } : null
  },
)

/**
 * A series at `<basePath>/series/<slug>`: its description and its parts
 * in part order, across the publications that carry them, as far as the
 * reader may read them.
 */
export async function SeriesPage({ config, params }: SeriesArgs) {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const loaded = await getCachedSeries(config, locale, slug)
  if (!loaded) {
    // An address no series has goes to the redirect rules.
    const { Redirects } = getContentServer(config)
    const payload = (await getReader(config, locale)).payload
    const url = buildPublicationPath(
      getPublicationOptions(payload).basePath,
      locale,
      SERIES_SEGMENT,
      slug,
    )
    return <Redirects locale={locale} url={url} />
  }
  const { reader, series } = loaded
  const [t, parts, description] = await Promise.all([
    getTranslations({ locale, namespace: 'publication' }),
    getSeriesParts(reader, series.id),
    series.description
      ? resolvePublicationLinks(reader, series.description)
      : null,
  ])
  const { basePath } = getPublicationOptions(reader.payload)

  return (
    <article>
      <PageHeader title={series.title} />
      <Section as="div" innerClassName="flex max-w-measure flex-col gap-8">
        {description && <RichText data={description} enableGutter={false} />}
        {parts.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <SeriesParts
            hrefOf={(publication, part) =>
              buildPublicationPath(
                basePath,
                locale,
                publication.slug,
                part.path,
              )
            }
            label={t('series')}
            partLabel={(number) => t('part', { number })}
            parts={parts}
          />
        )}
      </Section>
    </article>
  )
}

/** Returns a series page's metadata: its title. */
export async function generateSeriesMetadata({
  config,
  params,
}: SeriesArgs): Promise<Metadata> {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const loaded = await getCachedSeries(config, locale, slug)
  return loaded ? { title: loaded.series.title } : {}
}

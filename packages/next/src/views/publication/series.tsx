import { cache } from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { RichText } from '@pravahaone/next/content'
import { SeriesParts } from '@pravahaone/next/publication'
import { publicationOptions } from '@pravahaone/payload-publication'
import {
  publicationPath,
  SERIES_SEGMENT,
} from '@pravahaone/payload-publication/lib'
import {
  addressBookLinks,
  readSeries,
  readSeriesParts,
} from '@pravahaone/payload-publication/server'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { contentOf, localeIn, readerOf } from '../shared/site'

type SeriesArgs = ViewArgs<{ locale: string; slug: string }>

/** Reads a series once per request, for its page and its metadata. */
const seriesOf = cache(
  async (config: ConfigArg, locale: string, slug: string) => {
    const reader = await readerOf(config, locale)
    const series = await readSeries(reader, slug)
    return series ? { reader, series } : null
  },
)

/**
 * A series at `<basePath>/series/<slug>`: its description and its parts
 * in part order, across the publications that carry them, as far as the
 * reader may read them.
 */
export async function SeriesPage({ config, params }: SeriesArgs) {
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const loaded = await seriesOf(config, locale, slug)
  if (!loaded) {
    // An address no series has goes to the redirect rules.
    const { Redirects } = contentOf(config)
    const payload = (await readerOf(config, locale)).payload
    const url = publicationPath(
      publicationOptions(payload).basePath,
      locale,
      SERIES_SEGMENT,
      slug,
    )
    return <Redirects locale={locale} url={url} />
  }
  const { reader, series } = loaded
  const [t, parts, description] = await Promise.all([
    getTranslations({ locale, namespace: 'publication' }),
    readSeriesParts(reader, series.id),
    series.description ? addressBookLinks(reader, series.description) : null,
  ])
  const { basePath } = publicationOptions(reader.payload)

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
              publicationPath(basePath, locale, publication.slug, part.path)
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
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const loaded = await seriesOf(config, locale, slug)
  return loaded ? { title: loaded.series.title } : {}
}

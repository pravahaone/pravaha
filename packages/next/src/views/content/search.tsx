import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { SearchForm, SearchResults } from '@pravahaone/next/content'
import {
  getSearchResults,
  countSearchResults,
  getSearchConfig,
} from '@pravahaone/payload-content/search'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ViewArgs } from '../shared/args'
import {
  getContentServer,
  requireLocale,
  loadPayload,
  loadPravahaConfig,
  getSearchParam,
} from '../shared/site'

/**
 * The site's search, `?q=`, over the search plugin's index, which holds
 * body text and author names; the palette reads the same index for titles
 * and addresses. In another language than the default, what the default
 * one holds for the same search is counted and linked when it is more
 * than this one found.
 */
export async function SearchPage({ config, params, searchParams }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const query = getSearchParam((await searchParams)?.q) ?? ''
  const [t, payload, { site }] = await Promise.all([
    getTranslations({ locale, namespace: 'content' }),
    loadPayload(config),
    loadPravahaConfig(config),
  ])
  const { view } = getSearchConfig()
  const fallback = site.defaultLocale

  const [hits, found] = await Promise.all([
    getSearchResults({ limit: 24, locale, payload, query }),
    locale !== fallback && query
      ? countSearchResults({ locale: fallback, payload, query })
      : 0,
  ])
  const elsewhere =
    found > hits.length
      ? {
          count: found,
          href: `/${fallback}/search?${new URLSearchParams({ q: query })}`,
          language:
            new Intl.DisplayNames([locale], { type: 'language' }).of(
              fallback,
            ) ?? fallback,
        }
      : undefined

  return (
    <>
      <PageHeader title={t('search.title')}>
        <div className="max-w-200">
          <SearchForm />
        </div>
      </PageHeader>

      <Section as="div">
        {/* Rendered for every query, so a screen reader hears each new
            count as the results change under the typing. */}
        <p className="sr-only" role="status">
          {query
            ? hits.length > 0
              ? t('search.found', { count: hits.length })
              : t('search.noResults')
            : ''}
        </p>
        <SearchResults
          elsewhere={elsewhere}
          hits={hits}
          locale={locale}
          query={query}
          view={view}
        />
      </Section>
    </>
  )
}

/**
 * Returns the search page's title, with the site's name; its results are
 * never indexed, its links followed.
 */
export async function generateSearchMetadata({
  config,
  params,
}: ViewArgs): Promise<Metadata> {
  const locale = await requireLocale(config, (await params).locale)
  const [t, site] = await Promise.all([
    getTranslations({ locale, namespace: 'content' }),
    getContentServer(config).siteNameOf(locale),
  ])
  return {
    robots: { follow: true, index: false },
    title: t('search.metaTitle', { site }),
  }
}

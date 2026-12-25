import { cache } from 'react'
import type { Metadata } from 'next'
import { ChevronDown } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { getId } from '@pravahaone/core/lib'
import { RichText } from '@pravahaone/next/content'
import {
  Breadcrumb,
  Contents,
  EntryNavigation,
  InPageToc,
  SeriesParts,
} from '@pravahaone/next/publication'
import { extractPlainText, formatByline } from '@pravahaone/payload-content/lib'
import {
  isKindNumbered,
  getPublicationOptions,
} from '@pravahaone/payload-publication'
import {
  getChildEntries,
  getEntryNumbers,
  extractHeadings,
  buildPublicationPath,
  SERIES_SEGMENT,
} from '@pravahaone/payload-publication/lib'
import {
  resolvePublicationLinks,
  getAncestorEntries,
  getNeighborEntries,
  getEntries,
  getEntry,
  getSeriesParts,
} from '@pravahaone/payload-publication/server'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import { getContentServer, requireLocale, getReader } from '../shared/site'
import { getCachedPublication } from './publications'

type EntryArgs = ViewArgs<{ locale: string; path: string[]; slug: string }>

/** Reads an entry once per request, for its page and its metadata. */
const getCachedEntry = cache(
  async (config: ConfigArg, locale: string, slug: string, path: string) => {
    const publication = await getCachedPublication(config, locale, slug)
    if (!publication) return null
    const reader = await getReader(config, locale)
    const entry = await getEntry(reader, publication.id, path)
    return entry ? { entry, publication, reader } : null
  },
)

const getEntryPage = async ({ config, params }: EntryArgs) => {
  const { locale: raw, path: segments, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const path = segments.join('/')
  const loaded = await getCachedEntry(config, locale, slug, path)
  return loaded && { ...loaded, locale, path }
}

/**
 * An entry of a publication, with its trail, its neighbors, its series'
 * other parts, and the publication's contents and its own headings beside
 * it. An entry with no text of its own lists the entries beneath it.
 */
export async function EntryPage(args: EntryArgs) {
  const loaded = await getEntryPage(args)
  if (!loaded) {
    // An address no entry has goes to the redirect rules.
    const {
      locale: raw,
      path: segments,
      slug,
    } = await getRouteParams(args.params)
    const locale = await requireLocale(args.config, raw)
    const { Redirects } = getContentServer(args.config)
    const payload = (await getReader(args.config, locale)).payload
    const url = buildPublicationPath(
      getPublicationOptions(payload).basePath,
      locale,
      slug,
      segments.join('/'),
    )
    return <Redirects locale={locale} url={url} />
  }
  const { entry, locale, path, publication, reader } = loaded

  const t = await getTranslations({ locale, namespace: 'publication' })
  const seriesId = getId(entry.series)
  const [tree, parts, body] = await Promise.all([
    getEntries(reader, publication.id),
    seriesId ? getSeriesParts(reader, seriesId) : Promise.resolve([]),
    entry.body ? resolvePublicationLinks(reader, entry.body) : null,
  ])
  const { basePath } = getPublicationOptions(reader.payload)
  const base = buildPublicationPath(basePath, locale, publication.slug)
  const trail = getAncestorEntries(tree, path)
  const { next, previous } = getNeighborEntries(tree, path)
  const headings = extractHeadings(entry.body)
  const numbers = isKindNumbered(reader.payload, publication.kind)
    ? getEntryNumbers(tree)
    : undefined
  const number = numbers?.get(String(entry.id))
  const beneath = extractPlainText(entry.body).trim()
    ? []
    : getChildEntries(tree, path)
  // The names come from the entry's biographies and printed names, never
  // from `authors`, which says who may edit.
  const byline = formatByline(entry, locale)

  return (
    <article>
      <Section as="div" flush="bottom">
        <Breadcrumb
          items={[
            { href: base, title: publication.title },
            ...trail.map((ancestor) => ({
              href: `${base}/${ancestor.path}`,
              title: ancestor.title,
            })),
            { title: entry.title },
          ]}
          label={t('breadcrumb')}
        />
        <h1 className="mt-4 font-heading text-4xl text-balance md:text-5xl">
          {number && (
            <>
              <span className="tabular-nums">{number}</span>{' '}
            </>
          )}
          {entry.title}
        </h1>
        {entry.standfirst && (
          <p className="mt-4 max-w-measure text-lg text-muted-foreground">
            {entry.standfirst}
          </p>
        )}
        {byline && (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('by', { names: byline })}
          </p>
        )}
        {entry.provenance === 'extracted' && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t('extracted')}
            {entry.pageRange && ` · ${t('pages', { range: entry.pageRange })}`}
          </p>
        )}
        <details className="group mt-6 disclosure-motion rounded-md border border-border lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-md p-3 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            {t('contents')}
            <ChevronDown
              aria-hidden
              className="size-4 transition-transform group-open:rotate-180"
            />
          </summary>
          <Contents
            base={base}
            className="px-3 pb-3"
            current={path}
            label={t('contents')}
            numbers={numbers}
            tree={tree}
          />
        </details>
      </Section>
      <Section
        as="div"
        innerClassName="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]"
      >
        <div className="flex flex-col gap-8">
          {body && <RichText data={body} enableGutter={false} />}
          <Contents
            base={base}
            label={t('inThisEntry')}
            numbers={numbers}
            tree={beneath}
          />
          <EntryNavigation
            base={base}
            labels={{ next: t('next'), previous: t('previous') }}
            next={next}
            previous={previous}
          />
          <SeriesParts
            current={entry.id}
            href={
              typeof entry.series === 'object' && entry.series?.slug
                ? buildPublicationPath(
                    basePath,
                    locale,
                    SERIES_SEGMENT,
                    entry.series.slug,
                  )
                : undefined
            }
            hrefOf={(parent, part) =>
              buildPublicationPath(basePath, locale, parent.slug, part.path)
            }
            label={t('series')}
            partLabel={(number) => t('part', { number })}
            parts={parts}
          />
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col gap-8 overflow-y-auto text-sm">
            <Contents
              base={base}
              current={path}
              label={t('contents')}
              numbers={numbers}
              tree={tree}
            />
            <InPageToc headings={headings} label={t('inThisEntry')} />
          </div>
        </aside>
      </Section>
    </article>
  )
}

/**
 * Returns an entry's metadata: its standfirst, and its title with the
 * publication's.
 */
export async function generateEntryMetadata(
  args: EntryArgs,
): Promise<Metadata> {
  const loaded = await getEntryPage(args)
  if (!loaded) return {}
  const { entry, publication } = loaded
  return {
    description: entry.standfirst ?? undefined,
    title: `${entry.title} · ${publication.title}`,
  }
}

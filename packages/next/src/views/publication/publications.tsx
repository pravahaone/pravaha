import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import type { Payload } from 'payload'

import { Media, Pagination, RichText } from '@pravahaone/next/content'
import {
  Contents,
  DownloadLink,
  PublicationCard,
} from '@pravahaone/next/publication'
import {
  isKindNumbered,
  getPublicationOptions,
} from '@pravahaone/payload-publication'
import {
  getEntryNumbers,
  buildPublicationPath,
} from '@pravahaone/payload-publication/lib'
import {
  resolvePublicationLinks,
  getDownload,
  getEntries,
  getPublication,
  getPublications,
  hasDownloads,
} from '@pravahaone/payload-publication/server'
import type { Publication } from '@pravahaone/payload-publication/types'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import { getContentServer, requireLocale, getReader } from '../shared/site'

type PublicationArgs = ViewArgs<{ locale: string; slug: string }>
type PublicationsArgs = ViewArgs<{ locale: string; pageNumber?: string }>

type Translate = Awaited<ReturnType<typeof getTranslations<'publication'>>>

/**
 * Returns a kind as a reader sees it: the site's message for it
 * (`publication.kind.<value>`), else the plain label its list gives it.
 */
const getKindLabel = (
  t: Translate,
  payload: Payload,
  value: string,
): string => {
  const key = `kind.${value}` as Parameters<typeof t.has>[0]
  if (t.has(key)) return t(key)
  const label = getPublicationOptions(payload).kinds.find(
    (kind) => kind.value === value,
  )?.label
  return label && !label.startsWith('publication:') ? label : value
}

/**
 * Reads a publication once per request, for its page and its metadata.
 */
export const getCachedPublication: (
  config: ConfigArg,
  locale: string,
  slug: string,
) => Promise<null | Publication> = cache(async (config, locale, slug) =>
  getPublication(await getReader(config, locale), slug),
)

/**
 * A page of the publications the reader may see, as cards: `<basePath>`
 * is page 1, `<basePath>/page/<n>` the rest.
 */
export async function PublicationsPage({ config, params }: PublicationsArgs) {
  const { locale: raw, pageNumber } = await params
  const locale = await requireLocale(config, raw)
  const page = pageNumber === undefined ? 1 : Number(pageNumber)
  // A page number past the safe integers (`1e21`) names no page either.
  if (!Number.isSafeInteger(page) || page < 1) notFound()
  const t = await getTranslations({ locale, namespace: 'publication' })
  const reader = await getReader(config, locale)
  const publications = await getPublications(reader, { page })
  // Past the last page is not a page; the first stays one, empty or not.
  if (page > 1 && publications.docs.length === 0) notFound()
  const { basePath } = getPublicationOptions(reader.payload)
  // The lede speaks of taking a publication along only where one of those
  // listed has a file to download.
  const downloads = await hasDownloads(reader, publications.docs)

  return (
    <>
      <PageHeader
        lede={t(downloads ? 'intro' : 'introWithoutDownloads')}
        title={t('title')}
      />
      <Section as="div">
        {publications.docs.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <CardGrid columns={4}>
            {publications.docs.map((publication) => (
              <li key={publication.id}>
                <PublicationCard
                  href={buildPublicationPath(
                    basePath,
                    locale,
                    publication.slug,
                  )}
                  kindLabel={getKindLabel(t, reader.payload, publication.kind)}
                  publication={publication}
                />
              </li>
            ))}
          </CardGrid>
        )}
        {publications.totalPages > 1 && (
          <Pagination
            base={buildPublicationPath(basePath, locale)}
            className="mt-section-tight"
            page={page}
            totalPages={publications.totalPages}
          />
        )}
      </Section>
    </>
  )
}

/**
 * Returns the publications page's title, with its number from page 2 on.
 */
export async function generatePublicationsMetadata({
  config,
  params,
}: PublicationsArgs): Promise<Metadata> {
  const { locale: raw, pageNumber } = await params
  const t = await getTranslations({
    locale: await requireLocale(config, raw),
    namespace: 'publication',
  })
  return {
    title: pageNumber ? t('titlePage', { page: pageNumber }) : t('title'),
  }
}

/** A publication's front page: its cover, summary, contents and download. */
export async function PublicationPage({ config, params }: PublicationArgs) {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const publication = await getCachedPublication(config, locale, slug)
  const reader = await getReader(config, locale)
  if (!publication) {
    // An address no publication has goes to the redirect rules.
    const { Redirects } = getContentServer(config)
    const url = buildPublicationPath(
      getPublicationOptions(reader.payload).basePath,
      locale,
      slug,
    )
    return <Redirects locale={locale} url={url} />
  }

  const [t, tree, download, summary] = await Promise.all([
    getTranslations({ locale, namespace: 'publication' }),
    getEntries(reader, publication.id),
    getDownload(reader, publication),
    publication.summary
      ? resolvePublicationLinks(reader, publication.summary)
      : null,
  ])
  const base = buildPublicationPath(
    getPublicationOptions(reader.payload).basePath,
    locale,
    publication.slug,
  )
  const cover = typeof publication.cover === 'object' ? publication.cover : null
  const edition = [publication.volume, publication.edition]
    .filter(Boolean)
    .join(' · ')

  return (
    <article>
      <PageHeader
        eyebrow={[getKindLabel(t, reader.payload, publication.kind), edition]
          .filter(Boolean)
          .join(' · ')}
        title={publication.title}
      >
        {download ? (
          <DownloadLink
            file={download}
            label={
              download.kind === 'original'
                ? t('downloadOriginal')
                : t('download')
            }
          />
        ) : (
          publication.provenance === 'authored' &&
          publication.epubChangedAt && (
            <p className="text-sm text-muted-foreground">
              {t('downloadPending')}
            </p>
          )
        )}
      </PageHeader>
      <Section
        as="div"
        innerClassName="grid gap-8 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]"
      >
        {cover && (
          <Media
            className="w-full max-w-64"
            imgClassName="rounded-md"
            resource={cover}
            size="16rem"
          />
        )}
        <div className="flex flex-col gap-8">
          {summary && <RichText data={summary} enableGutter={false} />}
          <section aria-labelledby="contents-heading">
            <h2 className="mb-4 font-heading text-2xl" id="contents-heading">
              {t('contents')}
            </h2>
            <Contents
              base={base}
              label={t('contents')}
              numbers={
                isKindNumbered(reader.payload, publication.kind)
                  ? getEntryNumbers(tree)
                  : undefined
              }
              tree={tree}
            />
          </section>
        </div>
      </Section>
    </article>
  )
}

/** Returns a publication's metadata, from its own fields. */
export async function generatePublicationMetadata({
  config,
  params,
}: PublicationArgs): Promise<Metadata> {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const publication = await getCachedPublication(config, locale, slug)
  return getContentServer(config).generateMeta({
    collection: 'publications',
    doc: publication,
    locale,
  })
}

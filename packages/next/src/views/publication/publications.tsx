import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import type { Payload } from 'payload'

import { Media, RichText } from '@pravahaone/next/content'
import {
  Contents,
  DownloadLink,
  PublicationCard,
} from '@pravahaone/next/publication'
import { publicationOptions } from '@pravahaone/payload-publication'
import { publicationPath } from '@pravahaone/payload-publication/lib'
import {
  readDownload,
  readEntries,
  readPublication,
  readPublications,
} from '@pravahaone/payload-publication/server'
import type { Publication } from '@pravahaone/payload-publication/types'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { contentOf, localeIn, pageMetadata, readerOf } from '../shared/site'

type PublicationArgs = ViewArgs<{ locale: string; slug: string }>

type Translate = Awaited<ReturnType<typeof getTranslations<'publication'>>>

/**
 * Returns a kind as a reader sees it: the site's message for it
 * (`publication.kind.<value>`), else the plain label its list gives it.
 */
const kindLabelOf = (t: Translate, payload: Payload, value: string): string => {
  const key = `kind.${value}` as Parameters<typeof t.has>[0]
  if (t.has(key)) return t(key)
  const label = publicationOptions(payload).kinds.find(
    (kind) => kind.value === value,
  )?.label
  return label && !label.startsWith('publication:') ? label : value
}

/**
 * Reads a publication once per request, for its page and its metadata.
 */
export const publicationOf: (
  config: ConfigArg,
  locale: string,
  slug: string,
) => Promise<null | Publication> = cache(async (config, locale, slug) =>
  readPublication(await readerOf(config, locale), slug),
)

/** The publications the reader may see, as cards. */
export async function PublicationsPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'publication' })
  const reader = await readerOf(config, locale)
  const publications = await readPublications(reader)
  const { basePath } = publicationOptions(reader.payload)

  return (
    <>
      <PageHeader lede={t('intro')} title={t('title')} />
      <Section as="div">
        {publications.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <CardGrid columns={4}>
            {publications.map((publication) => (
              <li key={publication.id}>
                <PublicationCard
                  href={publicationPath(basePath, locale, publication.slug)}
                  kindLabel={kindLabelOf(t, reader.payload, publication.kind)}
                  publication={publication}
                />
              </li>
            ))}
          </CardGrid>
        )}
      </Section>
    </>
  )
}

/** The publications page's title. */
export const generatePublicationsMetadata = pageMetadata('publication', 'title')

/** A publication's front page: its cover, summary, contents and download. */
export async function PublicationPage({ config, params }: PublicationArgs) {
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const publication = await publicationOf(config, locale, slug)
  if (!publication) notFound()

  const reader = await readerOf(config, locale)
  const [t, tree, download] = await Promise.all([
    getTranslations({ locale, namespace: 'publication' }),
    readEntries(reader, publication.id),
    readDownload(reader, publication),
  ])
  const base = publicationPath(
    publicationOptions(reader.payload).basePath,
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
        eyebrow={[kindLabelOf(t, reader.payload, publication.kind), edition]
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
          publication.epubStale && (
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
          {publication.summary && (
            <RichText data={publication.summary} enableGutter={false} />
          )}
          <section aria-labelledby="contents-heading">
            <h2 className="mb-4 font-heading text-2xl" id="contents-heading">
              {t('contents')}
            </h2>
            <Contents base={base} label={t('contents')} tree={tree} />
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
  const { locale: raw, slug } = await params
  const locale = await localeIn(config, raw)
  const publication = await publicationOf(config, locale, slug)
  return contentOf(config).generateMeta({
    collection: 'publications',
    doc: publication,
    locale,
  })
}

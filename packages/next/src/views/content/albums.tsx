import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getAbsoluteUrl } from '@pravahaone/core/env'
import { serializeJsonLd } from '@pravahaone/core/lib'
import {
  AlbumCard,
  AlbumGallery,
  getImageSources,
  type GalleryPhoto,
} from '@pravahaone/next/content'
import { getContentSlugMap } from '@pravahaone/payload-content'
import {
  buildAlbumPath,
  buildImageGalleryJsonLd,
} from '@pravahaone/payload-content/lib'
import {
  ALBUM_PAGE_SIZE,
  isAlbumBehindSignIn,
  getAlbum,
  getAlbums,
} from '@pravahaone/payload-content/server'
import { buildSignInPath } from '@pravahaone/payload-profile/lib'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import {
  getContentServer,
  getPageFormatter,
  requireLocale,
  createMetadataGenerator,
  getReader,
  getSearchParam,
} from '../shared/site'

type AlbumArgs = ViewArgs<{ locale: string; slug: string }>

/**
 * Where a reader asks for a photo to be taken down: the page with the
 * contact form whose routes send such a request to whoever keeps the
 * albums.
 */
const REMOVAL_PAGE = '/contact'

/** A day, not a moment: read in UTC, as the day it was stored as. */
const DAY = { dateStyle: 'long', timeZone: 'UTC' } as const

/** The albums the reader may see, as cards. */
export async function AlbumsPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const [t, format, reader] = await Promise.all([
    getTranslations({ locale, namespace: 'content.albums' }),
    getPageFormatter(config, locale),
    getReader(config, locale),
  ])
  const albums = await getAlbums(reader)

  return (
    <>
      <PageHeader lede={t('intro')} title={t('title')} />
      <Section as="div">
        {albums.length === 0 ? (
          <p className="text-muted-foreground">{t('empty')}</p>
        ) : (
          <CardGrid columns={3}>
            {albums.map((album) => (
              <li key={album.id}>
                <AlbumCard
                  album={album}
                  date={
                    album.date
                      ? format.dateTime(new Date(album.date), DAY)
                      : undefined
                  }
                  href={`/${locale}${buildAlbumPath(album.slug)}`}
                />
              </li>
            ))}
          </CardGrid>
        )}
      </Section>
    </>
  )
}

/** Returns the albums page's title. */
export const generateAlbumsMetadata = createMetadataGenerator(
  'content.albums',
  'title',
)

/** Reads an album once per request, for its page and its metadata. */
const getCachedAlbum = cache(
  async (config: ConfigArg, locale: string, slug: string, pages: number) => {
    const reader = await getReader(config, locale)
    return {
      reader,
      view: await getAlbum(reader, slug, { limit: ALBUM_PAGE_SIZE * pages }),
    }
  },
)

/**
 * Returns how many pages of photos `?page=` asks for: 1 unless it names more.
 */
const parsePageCount = async (searchParams: AlbumArgs['searchParams']) => {
  const pages = Number(getSearchParam((await searchParams)?.page))
  // Past the safe integers (`1e21`) the read's limit is no number the
  // database takes.
  return Number.isSafeInteger(pages) && pages > 1 ? pages : 1
}

/**
 * An album's page, read with the reader's session: the album's access and
 * each photo's decide what is shown. A signed-out reader of an album that
 * is not public is asked to sign in; anyone else who may not see it is
 * told there is nothing there.
 */
export async function AlbumPage({ config, params, searchParams }: AlbumArgs) {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const t = await getTranslations({ locale, namespace: 'content.albums' })
  const pages = await parsePageCount(searchParams)
  const { reader, view } = await getCachedAlbum(config, locale, slug, pages)
  const signIn = buildSignInPath(locale, `/${locale}${buildAlbumPath(slug)}`)

  if (!view) {
    if (!reader.user && (await isAlbumBehindSignIn(reader.payload, slug))) {
      return (
        <PageHeader lede={t('signInBody')} title={t('signInTitle')}>
          <Link className={buttonVariants()} href={signIn}>
            {t('signIn')}
          </Link>
        </PageHeader>
      )
    }
    notFound()
  }

  const { album, morePhotosSignedIn, photos, totalPhotos } = view
  const format = await getPageFormatter(config, locale)
  const gallery: GalleryPhoto[] = photos.flatMap((photo) =>
    photo.width && photo.height
      ? [
          {
            alt: photo.alt ?? '',
            caption: photo.caption ?? undefined,
            height: photo.height,
            id: String(photo.id),
            sources: getImageSources(photo),
            width: photo.width,
          },
        ]
      : [],
  )
  const structured =
    album.access === 'public'
      ? buildImageGalleryJsonLd({
          datePublished: album.date,
          description: album.description,
          images: photos
            .filter((photo) => photo.access === 'public' && photo.url)
            .map((photo) => ({
              caption: photo.alt,
              url: getAbsoluteUrl(reader.payload, photo.url!),
            })),
          name: album.title,
          url: `${reader.payload.config.serverURL}/${locale}${buildAlbumPath(album.slug)}`,
        })
      : null

  return (
    <article>
      {structured ? (
        <script
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structured) }}
          type="application/ld+json"
        />
      ) : null}
      <PageHeader
        eyebrow={[
          album.date ? format.dateTime(new Date(album.date), DAY) : null,
          t('photoCount', { count: totalPhotos }),
        ]
          .filter(Boolean)
          .join(' · ')}
        lede={album.description ?? undefined}
        title={album.title}
      />
      <Section as="div" innerClassName="flex flex-col gap-6">
        {gallery.length > 0 ? (
          <AlbumGallery photos={gallery} />
        ) : (
          <p className="text-muted-foreground">{t('noPhotos')}</p>
        )}
        {photos.length < totalPhotos && (
          <Link
            className={buttonVariants({
              className: 'self-start',
              variant: 'outline',
            })}
            href={`/${locale}${buildAlbumPath(slug)}?page=${pages + 1}`}
            scroll={false}
          >
            {t('showMore')}
          </Link>
        )}
        {morePhotosSignedIn && (
          <p className="text-sm">
            {t.rich('signInForMore', {
              link: (chunks) => (
                <Link className="underline" href={signIn}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
        <p className="text-sm text-muted-foreground" data-album-removal="">
          {t.rich('removal', {
            link: (chunks) => (
              <Link className="underline" href={`/${locale}${REMOVAL_PAGE}`}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      </Section>
    </article>
  )
}

/**
 * Returns an album's metadata. Only a public album is indexed; one with
 * restricted access names no collection, so it has no canonical URL and
 * nothing a crawler is pointed at.
 */
export async function generateAlbumMetadata({
  config,
  params,
  searchParams,
}: AlbumArgs): Promise<Metadata> {
  const { locale: raw, slug } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const { reader, view } = await getCachedAlbum(
    config,
    locale,
    slug,
    await parsePageCount(searchParams),
  )
  if (!view) return { robots: { follow: false, index: false } }
  const { album } = view
  const everyone = album.access === 'public'
  const cover =
    everyone && album.cover && typeof album.cover === 'object'
      ? album.cover
      : null
  const meta = await getContentServer(config).generateMeta({
    ...(everyone
      ? { collection: getContentSlugMap(reader.payload).albums }
      : {}),
    doc: {
      meta: {
        description: album.description,
        image: cover as never,
        title: album.title,
      },
      slug: album.slug,
    },
    locale,
  })
  return everyone ? meta : { ...meta, robots: { follow: false, index: false } }
}

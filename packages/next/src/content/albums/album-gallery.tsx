'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Lightbox from 'yet-another-react-lightbox'
import Captions from 'yet-another-react-lightbox/plugins/captions'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/captions.css'

import { SizedImage } from '../media/sized-image'
import type { SizedSource } from '../media/sources'

/** One photo as the gallery draws it: plain data, from the page's read. */
export type GalleryPhoto = {
  alt: string
  caption?: string
  height: number
  id: string
  sources: readonly SizedSource[]
  width: number
}

/**
 * An album's photos in a grid, in the order its keeper gave them; a photo
 * opens in a lightbox that pages through the rest by key, button or swipe
 * and closes on Escape. Every file is fetched by the reader's browser from
 * the sizes Payload generated, since the album's access may be restricted.
 */
export function AlbumGallery({ photos }: { photos: readonly GalleryPhoto[] }) {
  const t = useTranslations('content.albums')
  const [open, setOpen] = useState(-1)

  return (
    <>
      <ul className="grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <button
              // A photo without alt text is named by its place in the album.
              aria-label={
                photo.alt
                  ? undefined
                  : t('lightbox.position', {
                      index: index + 1,
                      total: photos.length,
                    })
              }
              className="relative block aspect-square w-full overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
              data-album-photo=""
              onClick={() => setOpen(index)}
              type="button"
            >
              <SizedImage
                alt={photo.alt}
                className="object-cover"
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                sources={photo.sources}
              />
            </button>
          </li>
        ))}
      </ul>
      <Lightbox
        close={() => setOpen(-1)}
        index={Math.max(open, 0)}
        labels={{
          Carousel: t('lightbox.carousel'),
          Close: t('lightbox.close'),
          Lightbox: t('lightbox.lightbox'),
          Next: t('lightbox.next'),
          // ui-string: the lightbox's own name for this label, not text
          'Photo gallery': t('lightbox.gallery'),
          Previous: t('lightbox.previous'),
          Slide: t('lightbox.slide'),
          // The lightbox fills in its own `{index}` and `{total}`.
          '{index} of {total}': t('lightbox.position', {
            index: '{index}',
            total: '{total}',
          }),
        }}
        open={open >= 0}
        plugins={[Captions]}
        slides={photos.map((photo) => {
          const widest = [...photo.sources].sort((a, b) => b.width - a.width)[0]
          return {
            alt: photo.alt,
            description: photo.caption,
            height: photo.height,
            src: widest?.url ?? '',
            srcSet: photo.sources.map((source) => ({
              height:
                source.height ??
                Math.round((source.width * photo.height) / photo.width),
              src: source.url,
              width: source.width,
            })),
            width: photo.width,
          }
        })}
      />
    </>
  )
}

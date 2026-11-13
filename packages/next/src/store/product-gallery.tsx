'use client'

import { useState } from 'react'
import { cn } from 'cn'
import { useTranslations } from 'next-intl'

import { Media } from '@pravahaone/next/content'
import type { Media as MediaType } from '@pravahaone/payload-store/types'

export type GalleryImage = {
  id?: null | string
  media: MediaType
}

/**
 * The primary image large with the others as a thumbnail strip; the
 * caller sorts the primary first. Client-side only for the thumbnail
 * click-to-swap state.
 */
export function ProductGallery({ images }: { images: GalleryImage[] }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const t = useTranslations('store.product')

  if (images.length === 0) return null

  const active = images[Math.min(activeIndex, images.length - 1)]!

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-border">
        <Media resource={active.media} />
      </div>

      {images.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {images.map((image, index) => (
            <button
              key={image.id ?? index}
              aria-current={index === activeIndex}
              aria-label={t('showImage', {
                index: index + 1,
                total: images.length,
              })}
              className={cn(
                'size-16 overflow-hidden rounded-md border transition-colors',
                index === activeIndex ? 'border-foreground' : 'border-border',
              )}
              onClick={() => setActiveIndex(index)}
              type="button"
            >
              <Media
                imgClassName="size-full object-cover"
                resource={image.media}
                size="64px"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

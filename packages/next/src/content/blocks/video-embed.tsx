'use client'

import { useState } from 'react'
import { cn } from 'cn'
import { Play } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { parseEmbedUrl } from '@pravahaone/payload-content/lib'
import type { VideoEmbedBlock as VideoEmbedBlockProps } from '@pravahaone/payload-content/types'

import { Media } from '../media/media'

/**
 * A video from a player elsewhere, gated by a click: until then the block
 * is the poster and a play control, and nothing of the player has loaded;
 * on the click the player's no-tracking iframe takes its place, playing.
 * That is the consent the compliance requirement asks for, given per
 * video by the visitor who wants it, without a banner.
 */
export function VideoEmbedBlock({
  className,
  poster,
  title,
  url,
}: VideoEmbedBlockProps & { className?: string }) {
  const t = useTranslations('content.blocks')
  const [playing, setPlaying] = useState(false)
  const embed = parseEmbedUrl(url)
  if (!embed) return null
  const image = poster && typeof poster === 'object' ? poster : null

  return (
    <div
      className={cn(
        'relative aspect-video overflow-hidden rounded-lg bg-black',
        className,
      )}
    >
      {playing ? (
        <iframe
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
          referrerPolicy="strict-origin-when-cross-origin"
          src={embed.src}
          title={title}
        />
      ) : (
        <button
          aria-label={t('play', { title })}
          className="group absolute inset-0 flex size-full items-center justify-center"
          onClick={() => setPlaying(true)}
          type="button"
        >
          {image && (
            <Media
              fill
              htmlElement={null}
              imgClassName="object-cover opacity-90 transition-opacity group-hover:opacity-100"
              resource={image}
              size="100vw"
            />
          )}
          <span className="relative flex size-16 items-center justify-center rounded-full bg-white/90 text-black shadow-lg transition-transform group-hover:scale-105">
            <Play aria-hidden className="ms-1 size-7" fill="currentColor" />
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent p-4 text-start text-sm text-white">
            {title}
          </span>
        </button>
      )}
    </div>
  )
}

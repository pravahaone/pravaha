'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { PauseIcon, PlayIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { MediaProps as MediaProps } from './media-props'

/**
 * Video from the Media collection, rendered as a muted, looping background
 * with a pause/play control (WCAG 2.2.2). The source is `resource.url` with
 * `updatedAt` as a cache tag, so a storage adapter's absolute URL passes
 * through unchanged. Playback and the `<source>` itself are decided in an
 * effect, since the server knows neither the motion preference nor the
 * viewport: the `<source>` renders only on a wide viewport with motion allowed
 * and no `saveData`, so a phone fetches nothing and a video hero needs a
 * poster.
 */
export function VideoMedia(props: MediaProps) {
  const { onClick, resource, videoClassName } = props
  const t = useTranslations('content.video')

  const videoRef = useRef<HTMLVideoElement>(null)

  // False until the effect knows the motion preference, so server and client
  // agree.
  const [playing, setPlaying] = useState(false)

  // False on the server, so no `<source>` is in flight before the effect runs.
  const [wantsVideo, setWantsVideo] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')

    // Tailwind's `md`, in `rem` so it moves with the base font size; its own
    // listener follows a rotation or a resize.
    const wide = window.matchMedia('(min-width: 48rem)')

    const apply = () => {
      const allowed = !query.matches

      // `navigator.connection` is Chromium-only; elsewhere no signal is no
      // request to save data.
      const saveData = Boolean(
        (
          navigator as Navigator & {
            connection?: { saveData?: boolean }
          }
        ).connection?.saveData,
      )

      // Under reduced motion the video is never fetched, not merely paused;
      // one loaded before it stopped being wanted is paused.
      const wants = wide.matches && allowed && !saveData
      setWantsVideo(wants)

      const video = videoRef.current
      if (!video) return

      // A browser blocks unmuted autoplay, and the `muted` attribute alone
      // does not reliably survive hydration.
      video.muted = true

      if (wants) {
        // `play()` can reject (a data-saver mode, a battery policy), and the
        // control then shows play.
        void video.play().then(
          () => setPlaying(true),
          () => setPlaying(false),
        )
      } else {
        video.pause()
        setPlaying(false)
      }
    }

    apply()
    query.addEventListener('change', apply)
    wide.addEventListener('change', apply)
    return () => {
      query.removeEventListener('change', apply)
      wide.removeEventListener('change', apply)
    }
  }, [])

  const toggle = useCallback(() => {
    const video = videoRef.current
    if (!video) return

    if (video.paused) {
      void video.play().then(
        () => setPlaying(true),
        () => setPlaying(false),
      )
    } else {
      video.pause()
      setPlaying(false)
    }
  }, [])

  if (!resource || typeof resource !== 'object') return null

  const { url, updatedAt } = resource

  if (!url) return null

  return (
    <>
      <video
        className={cn(videoClassName)}
        // No `autoPlay`: the effect starts playback, so reduced motion holds
        // from the first frame.
        controls={false}
        loop
        muted
        onClick={onClick}
        // The browser can pause on its own (picture-in-picture, a suspended
        // tab).
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        playsInline
        // The only thing shown when the video is not fetched.
        poster={props.posterUrl}
        preload={props.posterUrl ? 'metadata' : 'auto'}
        ref={videoRef}
      >
        {/* A `<video>` with no `<source>` issues no request; a hidden one with
            a `<source>` still downloads. */}
        {wantsVideo && (
          <source
            src={`${url}?${updatedAt}`}
            type={resource.mimeType ?? undefined}
          />
        )}
      </video>

      {/* `wantsVideo` folds in reduced motion: with nothing playing there is
          nothing to pause. */}
      {wantsVideo && (
        <button
          // A fixed dark veil with a light glyph, since the footage ignores the
          // theme and a hero's `data-theme` cannot reach the palette's dark
          // rules. `black/55` keeps `--on-media-light` at 4.62:1 over white
          // footage (WCAG 1.4.11), the worst case `getScrimAlpha`'s 0.55
          // assumes.
          className={cn(
            'absolute inset-e-4 bottom-4 z-20 grid size-9 place-items-center rounded-full',
            'bg-black/55 text-on-media-light backdrop-blur-sm',
            'hover:bg-black/70',
            'focus-visible:ring-2 focus-visible:ring-on-media-light focus-visible:outline-none',
          )}
          onClick={toggle}
          type="button"
        >
          {/* The name says what the control will do; the icons are
              decorative. */}
          <span className="sr-only">{playing ? t('pause') : t('play')}</span>
          {playing ? (
            <PauseIcon aria-hidden className="size-4" />
          ) : (
            <PlayIcon aria-hidden className="size-4" />
          )}
        </button>
      )}
    </>
  )
}

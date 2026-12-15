import type { Media as MediaType } from '@pravahaone/payload-content/types'
import { getBackdropScrim, type BackdropRegion } from '@pravahaone/theme/color'

import { Media } from '../media/media'

type MaybeUpload = MediaType | null | number | string | undefined

const asDocument = (value: MaybeUpload): MediaType | null =>
  value && typeof value === 'object' ? value : null

const isVideo = (media: MediaType | null) =>
  Boolean(media?.mimeType?.startsWith('video/'))

/**
 * Everything behind a hero's text: the image or video, and the scrim, an
 * overlay measured from the region the text covers so the text keeps its
 * contrast. Every hero shares it, so the measurement is the same for all.
 * The poster is measured when there is one (`sharp` decodes no video
 * frame), else the media, else a fixed fallback applies.
 */
export function HeroBackground({
  media: mediaProp,
  posterImage,
  region = 'all',
}: {
  media: MaybeUpload
  posterImage?: MaybeUpload
  /** Which third of the image the hero's text covers. See `BackdropRegion`. */
  region?: BackdropRegion
}) {
  const media = asDocument(mediaProp)
  const poster = asDocument(posterImage)

  if (!media) return null

  const video = isVideo(media)

  // The poster is measured first, for an image too: once set, it is what a
  // reduced-motion visitor sees.
  const scrim = getBackdropScrim(poster ?? media, region)

  const posterUrl = poster?.url
    ? `${poster.url}?${poster.updatedAt}`
    : undefined

  return (
    <>
      {/* `htmlElement={null}` renders `Media` as a Fragment, so the image's
          `fill` and the video's `absolute inset-0` resolve against the
          hero's `relative` container. */}
      <Media
        fill={!video}
        htmlElement={null}
        imgClassName="object-cover"
        posterUrl={posterUrl}
        priority
        resource={media}
        // A bare `<video>` gets no inset or object-fit from `fill`.
        videoClassName="absolute inset-0 z-0 size-full object-cover"
      />

      {/* Flat, not a gradient: a gradient holds contrast only where it is
          dense. */}
      <div
        aria-hidden
        className="absolute inset-0 z-10"
        style={{ backgroundColor: `rgb(${scrim.scrimRgb} / ${scrim.alpha})` }}
      />
    </>
  )
}

/**
 * Returns the attributes a hero renders on itself so the header sits
 * transparently over it, from a `'top'` measurement wherever the hero's copy
 * sits; `{}` when there is no media, which leaves the header opaque.
 */
export function getHeaderOverlayAttrs({
  media: mediaProp,
  posterImage,
}: {
  media: MaybeUpload
  posterImage?: MaybeUpload
}) {
  const media = asDocument(mediaProp)
  if (!media) return {}

  const poster = asDocument(posterImage)
  const scrim = getBackdropScrim(poster ?? media, 'top')

  // `visible` is the first paint's truth (the page opens at the top) and is
  // kept current by `HeaderOverlaySentinel`, which the hero renders.
  return {
    'data-header-overlay': '',
    'data-header-overlay-tone': scrim.direction === 'light' ? 'light' : 'dark',
    'data-header-overlay-visible': 'true',
  } as const
}

/**
 * Returns the text treatment for a hero over this background. It repeats
 * `HeroBackground`'s `getBackdropScrim` call, since the classes land on an
 * ancestor of the background.
 */
export function getHeroTextTreatment({
  media,
  posterImage,
  region = 'all',
}: {
  media: MaybeUpload
  posterImage?: MaybeUpload
  region?: BackdropRegion
}) {
  const document = asDocument(media)

  if (!document) {
    return {
      className: undefined,
      // Not over media at all, a different question from the backdrop's
      // brightness.
      onMedia: false,
      proseClassName: undefined,
      style: undefined,
    }
  }

  const scrim = getBackdropScrim(asDocument(posterImage) ?? document, region)
  const onDarkBackdrop = scrim.direction === 'light'

  return {
    // Reaches inherited color only; `prose` needs `proseClassName`.
    className: onDarkBackdrop ? 'text-on-media-light' : 'text-on-media-dark',
    // Over media; see the null branch.
    onMedia: true,
    // Required on every `RichText` in a media hero, on the `prose` element
    // itself: `prose` sets `color` from `--tw-prose-*` and `dark:prose-invert`
    // flips it under any dark ancestor, so the hero's color never reaches it.
    proseClassName: onDarkBackdrop
      ? 'prose-on-media-light'
      : 'prose-on-media-dark',
    // The scrim's color as `--on-media-veil`, for `outlineOnMedia` and any
    // surface over hero media: a veil in the scrim's direction raises the
    // label's contrast, one towards the label erodes it.
    style: { '--on-media-veil': onDarkBackdrop ? '0 0 0' : '255 255 255' } as
      | React.CSSProperties
      | undefined,
  }
}

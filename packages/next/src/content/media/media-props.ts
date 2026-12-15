import type { ElementType, Ref } from 'react'
import type { StaticImageData } from 'next/image'

import type { Media as MediaType } from '@pravahaone/payload-content/types'

export interface MediaProps {
  alt?: string
  className?: string
  fill?: boolean // for NextImage only
  /**
   * Whether the picture is drawn from the sizes Payload generated, fetched
   * by the reader's browser, never through the image optimizer: for a
   * picture with restricted access, which the optimizer would fetch without
   * the reader's session and keep after the picture is taken down.
   */
  fromSizes?: boolean
  htmlElement?: ElementType | null
  pictureClassName?: string
  imgClassName?: string
  onClick?: () => void
  onLoad?: () => void
  loading?: 'lazy' | 'eager' // for NextImage only
  /**
   * The still frame for a video, shown before the first frame decodes and
   * instead of playback when the visitor prefers reduced motion. A URL, not
   * a Media document, since `<video poster>` takes a plain URL.
   *
   * A hero's scrim is measured from it: `sharp` cannot decode a video frame,
   * so a hero with a video background needs a poster.
   */
  posterUrl?: string
  priority?: boolean // for NextImage only
  ref?: Ref<HTMLImageElement | HTMLVideoElement | null>
  resource?: MediaType | string | number | null // for Payload media
  size?: string // for NextImage only
  src?: StaticImageData // for static media
  videoClassName?: string
}

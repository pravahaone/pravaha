import { Fragment } from 'react'

import { ImageMedia } from './image-media'
import type { MediaProps } from './media-props'
import { VideoMedia } from './video-media'

/**
 * An upload as the site shows it: a picture through `next/image` with the
 * sizes the collection generated, or a video where the file is one.
 */
export function Media(props: MediaProps) {
  const { className, htmlElement = 'div', resource } = props

  const isVideo =
    typeof resource === 'object' && resource?.mimeType?.includes('video')
  const Tag = htmlElement || Fragment

  return (
    <Tag
      {...(htmlElement !== null
        ? {
            className,
          }
        : {})}
    >
      {isVideo ? <VideoMedia {...props} /> : <ImageMedia {...props} />}
    </Tag>
  )
}

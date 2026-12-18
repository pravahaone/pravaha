import { Fragment } from 'react'

import { ImageMedia } from './image-media'
import type { MediaProps } from './media-props'
import { VideoMedia } from './video-media'

/**
 * An upload as the site shows it: a picture through `next/image` with the
 * sizes the collection generated, a video where the file is one, a sound
 * file in the browser's own player, and any other file (a PDF, a document)
 * as a link to it, named by its alt text or its file name. Only a picture
 * has a width and a height for `next/image`.
 */
export function Media(props: MediaProps) {
  const { className, htmlElement = 'div', resource } = props

  const file = typeof resource === 'object' ? resource : null
  const mimeType = file?.mimeType ?? ''
  const isVideo = mimeType.includes('video')
  const Tag = htmlElement || Fragment

  let shown = isVideo ? <VideoMedia {...props} /> : <ImageMedia {...props} />
  if (file?.url && mimeType.startsWith('audio/')) {
    shown = <audio controls preload="metadata" src={file.url} />
  } else if (
    file?.url &&
    mimeType &&
    !isVideo &&
    !mimeType.startsWith('image/')
  ) {
    shown = <a href={file.url}>{file.alt || file.filename}</a>
  }

  return (
    <Tag
      {...(htmlElement !== null
        ? {
            className,
          }
        : {})}
    >
      {shown}
    </Tag>
  )
}

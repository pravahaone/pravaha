import type { StaticImageData } from 'next/image'
import { cn } from 'cn'

import type { MediaBlock as MediaBlockProps } from '@pravahaone/payload-content/types'

import { Media } from '../media/media'
import { RichText } from '../rich-text'

type Props = MediaBlockProps & {
  breakout?: boolean
  captionClassName?: string
  className?: string
  imgClassName?: string
  staticImage?: StaticImageData
}

/**
 * The media block: its image or video and caption, with no container of its
 * own. `Section` contains it through `RenderBlocks`, and `RichText` through
 * its prose column. It takes no gutter or container props, since a call
 * site that turned one on would nest two containers.
 */
export function MediaBlock(props: Props) {
  const { captionClassName, className, imgClassName, media, staticImage } =
    props

  let caption
  if (media && typeof media === 'object') caption = media.caption

  return (
    <div className={className}>
      {(media || staticImage) && (
        <Media
          imgClassName={cn(
            'rounded-[0.8rem] border border-border',
            imgClassName,
          )}
          resource={media}
          src={staticImage}
        />
      )}
      {caption && (
        <div className={cn('mt-6', captionClassName)}>
          <RichText data={caption} enableGutter={false} />
        </div>
      )}
    </div>
  )
}

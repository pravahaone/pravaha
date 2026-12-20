import { cn } from 'cn'

import type { Page } from '@pravahaone/payload-content/types'

import { CMSLink } from '../link'
import { RichText } from '../rich-text'
import { HeaderOverlaySentinel } from './header-overlay-sentinel'
import {
  getHeaderOverlayAttrs,
  HeroBackground,
  getHeroTextTreatment,
} from './hero-background'
import { HeroTitle } from './hero-title'

/**
 * The full-bleed hero: copy centered over an image or a video, with a scrim
 * measured from the image's middle third (a video's poster, since `sharp`
 * decodes no video frame). It pulls up behind the header through
 * `[data-header-overlay]`, which the app's CSS offsets by `--header-height`.
 */
export function HighImpactHero({
  links,
  media,
  page,
  posterImage,
  richText,
}: Page['hero'] & { page?: Page }) {
  // The third the copy sits in, shared by the text treatment and the scrim;
  // moving the copy moves the region.
  const region = 'middle'

  const {
    className: textClassName,
    onMedia,
    proseClassName,
    style,
  } = getHeroTextTreatment({ media, posterImage, region })

  return (
    <div
      {...getHeaderOverlayAttrs({ media, posterImage })}
      className={cn('relative flex items-center justify-center', textClassName)}
      // No `data-theme` stamp: the palette's dark rules need `data-palette` at
      // or below the dark element, and it is on `<html>`. What sits on the
      // media reads `--on-media-*`, and `style` publishes `--on-media-veil`.
      style={style}
    >
      {/* Layers are explicit (media 0, scrim 10, content 20), since a
          `<video>` background is not `next/image` and needs its own. */}
      <div className="relative z-20 container flex min-h-[70vh] items-center justify-center py-section">
        <div className="max-w-measure-tight md:text-center">
          <HeroTitle page={page} richText={richText} />
          {richText && (
            // `prose` sets its own colors, so `proseClassName` is required.
            <RichText
              className={cn('mb-6', proseClassName)}
              data={richText}
              enableGutter={false}
            />
          )}
          {Array.isArray(links) && links.length > 0 && (
            <ul className="flex flex-wrap gap-4 md:justify-center">
              {links.map(({ link }, i) => (
                <li key={i}>
                  {/* `onMedia` keeps an outline button from painting
                      `bg-background` over the media. */}
                  <CMSLink {...link} onMedia={onMedia} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <HeroBackground media={media} posterImage={posterImage} region={region} />
      <HeaderOverlaySentinel />
    </div>
  )
}

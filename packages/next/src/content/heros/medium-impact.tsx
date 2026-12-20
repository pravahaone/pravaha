import type { Page } from '@pravahaone/payload-content/types'

import { CMSLink } from '../link'
import { Media } from '../media/media'
import { RichText } from '../rich-text'
import { HeroTitle } from './hero-title'

/**
 * The hero where the media sits beside the text rather than behind it.
 *
 * It needs no scrim (the contrast overlay the other heroes measure): the
 * copy sits on the page's own background, where the palette's tokens hold
 * their contrast. `HeroBackground` does not belong here: it would darken an
 * image nothing is written over, and its `absolute inset-0` layers need a
 * positioned full-bleed parent this layout does not have.
 *
 * It still accepts a video, since `media` is one field shared with
 * `HighImpactHero`; `VideoMedia` supplies the pause control and honors
 * `prefers-reduced-motion`.
 */
export function MediumImpactHero({
  links,
  media,
  page,
  posterImage,
  richText,
}: Page['hero'] & { page?: Page }) {
  const poster =
    posterImage && typeof posterImage === 'object' ? posterImage : null

  return (
    <div>
      <div className="container mb-8">
        <HeroTitle page={page} richText={richText} />
        {richText && (
          <RichText className="mb-6" data={richText} enableGutter={false} />
        )}

        {Array.isArray(links) && links.length > 0 && (
          <ul className="flex flex-wrap gap-4">
            {links.map(({ link }, i) => (
              <li key={i}>
                <CMSLink {...link} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="container">
        {media && typeof media === 'object' && (
          <div>
            <Media
              // `relative` anchors `VideoMedia`'s absolute pause control, which
              // a static wrapper would send to the page.
              className="relative -mx-4 md:-mx-8 2xl:-mx-16"
              posterUrl={
                poster?.url ? `${poster.url}?${poster.updatedAt}` : undefined
              }
              priority
              resource={media}
              // Not `fill`: this media is in flow, so it sizes from its own
              // intrinsic dimensions and the video simply spans the column.
              videoClassName="w-full"
            />
            {media?.caption && (
              <div className="mt-3">
                <RichText data={media.caption} enableGutter={false} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

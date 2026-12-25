import { Fragment } from 'react'
import { cn } from 'cn'
import { getTimeZone, getTranslations } from 'next-intl/server'

import { formatByline, type BylineLink } from '@pravahaone/payload-content/lib'
import type { Post } from '@pravahaone/payload-content/types'

import { BylineNames } from '../byline-names'
import { formatListingDate } from '../listing/format-date'
import { getSiteFormatter } from '../site-formatter'
import { HeaderOverlaySentinel } from './header-overlay-sentinel'
import {
  getHeaderOverlayAttrs,
  HeroBackground,
  getHeroTextTreatment,
} from './hero-background'

/**
 * The post hero: tags, title, authors and date bottom-aligned over
 * `heroImage`, or an ordinary title block when there is no image. The scrim
 * is flat and measured from the bottom third, where the copy sits, by its
 * brightest covered cell; the region moves with the copy. The on-media text
 * treatment and the header overlay apply only over an image.
 */
export async function PostHero({
  byline,
  country,
  locale,
  post,
}: {
  /** The byline's names with their biographies' addresses, where read. */
  byline?: readonly BylineLink[]
  /**
   * The site's country (`getSiteCountry`), which the date is written in with
   * the page's language.
   */
  country?: string
  /**
   * The page's locale; the labels beside the byline and the date are messages.
   */
  locale: string
  post: Post
}) {
  const t = await getTranslations({ locale, namespace: 'content.posts' })
  const format = await getSiteFormatter(locale, country)
  // `publishedAt` is a moment: its day is the one on the site's clock.
  const timeZone = await getTimeZone({ locale })
  const { heroImage, publishedAt, title, tags } = post

  // The biographies the post is shown under, populated by the read (bare
  // ids name nobody), then its printed names.
  const names = formatByline(post, locale)
  const hasAuthors = names !== ''

  const hasImage = Boolean(heroImage && typeof heroImage === 'object')

  // The copy is `items-end`.
  const region = 'bottom'

  const { className: textClassName, style } = getHeroTextTreatment({
    media: heroImage,
    region,
  })

  return (
    <div
      {...getHeaderOverlayAttrs({ media: heroImage })}
      className="relative flex items-end"
      // No `data-theme` stamp, as in `HighImpactHero`; `style` publishes
      // `--on-media-veil`.
      style={style}
    >
      <div
        className={cn(
          // Media 0, scrim 10, content 20, as in `HighImpactHero`.
          'relative z-20 container flex flex-col justify-end py-section lg:grid lg:grid-cols-[1fr_48rem_1fr]',
          // The height is on the content, so a post without an image gets a
          // title block rather than 60vh of blank page.
          hasImage && 'min-h-[60vh]',
          textClassName,
        )}
      >
        <div className="col-span-1 col-start-1 md:col-span-2 md:col-start-2">
          <div className="mb-6 text-sm uppercase">
            {tags?.map((tag, index) => {
              if (typeof tag === 'object' && tag !== null) {
                const { title: tagTitle } = tag

                const titleToUse = tagTitle || t('untitledTag')

                const isLast = index === tags.length - 1

                return (
                  <Fragment key={index}>
                    {titleToUse}
                    {!isLast && <Fragment>, &nbsp;</Fragment>}
                  </Fragment>
                )
              }
              return null
            })}
          </div>

          <div className="">
            <h1 className="mb-6 text-3xl md:text-5xl lg:text-6xl">{title}</h1>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:gap-16">
            {hasAuthors && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <p className="text-sm">{t('author')}</p>

                  <p>
                    {byline ? (
                      <BylineNames links={byline} locale={locale} />
                    ) : (
                      names
                    )}
                  </p>
                </div>
              </div>
            )}
            {publishedAt && (
              <div className="flex flex-col gap-1">
                <p className="text-sm">{t('published')}</p>

                <time dateTime={publishedAt}>
                  {formatListingDate(publishedAt, format, {}, timeZone)}
                </time>
              </div>
            )}
          </div>
        </div>
      </div>
      <HeroBackground media={heroImage} region={region} />
      <HeaderOverlaySentinel />
    </div>
  )
}

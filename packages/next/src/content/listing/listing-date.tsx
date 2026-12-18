import { getTranslations } from 'next-intl/server'

import type { ListingItem } from '@pravahaone/payload-content/lib'

import { getSiteFormatter } from '../site-formatter'
import { formatListingDate } from './format-date'

/**
 * A date as far as it is known, in a `<time>`: the period its precision
 * names, a span where it has an end, and "c." in the page's language where
 * it is approximate. The machine-readable value is the date as stored.
 */
export async function ListingDate({
  className,
  country,
  date,
  dated,
  locale,
  timezone,
}: {
  className?: string
  /**
   * The site's country (`getSiteCountry`), which the date is written in with
   * the page's language.
   */
  country?: string
  /** An ISO date. */
  date: string
  dated?: ListingItem['dated']
  locale: string
  /**
   * The zone of a moment on a clock, a session's start or a post's
   * publication, which the item carries; a calendar date has none.
   */
  timezone?: string
}) {
  const formatted = formatListingDate(
    date,
    await getSiteFormatter(locale, country),
    dated,
    timezone,
  )
  const t = dated?.circa
    ? await getTranslations({ locale, namespace: 'content.listing' })
    : undefined
  return (
    <time className={className} dateTime={date}>
      {t ? t('circa', { date: formatted }) : formatted}
    </time>
  )
}

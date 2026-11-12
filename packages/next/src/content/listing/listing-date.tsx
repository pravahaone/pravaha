import { getTranslations } from 'next-intl/server'

import type { ListingItem } from '@pravahaone/payload-content/lib'

import { formatListingDate } from './format-date'

/**
 * A date as far as it is known, in a `<time>`: the period its precision
 * names, a span where it has an end, and "c." in the page's language where
 * it is approximate. The machine-readable value is the date as stored.
 */
export async function ListingDate({
  className,
  date,
  dated,
  locale,
  timeZone,
}: {
  className?: string
  /** An ISO date. */
  date: string
  dated?: ListingItem['dated']
  locale: string
  /**
   * The zone of a moment on a clock, a session's start; a calendar date has
   * none.
   */
  timeZone?: string
}) {
  const formatted = formatListingDate(date, locale, dated, timeZone)
  const t = dated?.circa
    ? await getTranslations({ locale, namespace: 'content.listing' })
    : undefined
  return (
    <time className={className} dateTime={date}>
      {t ? t('circa', { date: formatted }) : formatted}
    </time>
  )
}

import type { DateTimeFormatOptions } from 'next-intl'

import type { ListingItem } from '@pravahaone/payload-content/lib'

import type { SiteFormatter } from '../site-formatter'

/**
 * How much of a date is known, and whether it is a span, as an item carries it.
 */
export type DatedParts = Pick<NonNullable<ListingItem['dated']>, 'end'> & {
  precision?: NonNullable<ListingItem['dated']>['precision']
}

/** What of a date each precision prints. */
const PARTS: Record<
  NonNullable<DatedParts['precision']>,
  DateTimeFormatOptions
> = {
  day: { dateStyle: 'medium' },
  month: { month: 'long', year: 'numeric' },
  year: { year: 'numeric' },
}

/**
 * Returns a date as a listing shows it, with the page's formatter
 * (`getSiteFormatter`, `useSiteFormatter`): the day as stored, not shifted
 * to the viewer's zone, since a listing's date is a calendar date. A moment
 * on a clock (a session's start, a post's publication) is the day it falls
 * on in `timeZone`.
 * Where the item keeps how much is known, only that prints ("1957", "March
 * 1957"), and a span prints as one ("1938–1965"). Whether it is approximate
 * is the caller's to say.
 */
export const formatListingDate = (
  iso: string,
  format: SiteFormatter,
  { end, precision = 'day' }: DatedParts = {},
  timeZone = 'UTC',
): string => {
  const options = { ...PARTS[precision], timeZone }
  const start = new Date(iso)
  return end && new Date(end).getTime() > start.getTime()
    ? format.dateTimeRange(start, new Date(end), options)
    : format.dateTime(start, options)
}

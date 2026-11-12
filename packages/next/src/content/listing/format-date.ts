import type { ListingItem } from '@pravahaone/payload-content/lib'

/**
 * How much of a date is known, and whether it is a span, as an item carries it.
 */
export type DatedParts = Pick<NonNullable<ListingItem['dated']>, 'end'> & {
  precision?: NonNullable<ListingItem['dated']>['precision']
}

/** What of a date each precision prints. */
const PARTS: Record<
  NonNullable<DatedParts['precision']>,
  Intl.DateTimeFormatOptions
> = {
  day: { dateStyle: 'medium' },
  month: { month: 'long', year: 'numeric' },
  year: { year: 'numeric' },
}

/**
 * A date as a listing shows it, in the page's language. The day as stored,
 * not shifted to the viewer's zone: a listing's date is a calendar date, and
 * a server render has no viewer. A moment on a clock (a session's start)
 * is the day it falls on in `timeZone`, its place's. Where the item keeps
 * how much of it is known, only that is printed ("1957", "March
 * 1957"), and a span prints as one, "1938–1965". Whether it is approximate
 * is the caller's to say, in its own words for "c.".
 */
export const formatListingDate = (
  iso: string,
  locale: string,
  { end, precision = 'day' }: DatedParts = {},
  timeZone = 'UTC',
): string => {
  const format = new Intl.DateTimeFormat(locale, {
    ...PARTS[precision],
    timeZone,
  })
  const start = new Date(iso)
  return end && new Date(end).getTime() > start.getTime()
    ? format.formatRange(start, new Date(end))
    : format.format(start)
}

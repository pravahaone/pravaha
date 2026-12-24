import { getDayInZone } from '@pravahaone/core/lib'
import type { ListingItem } from '@pravahaone/payload-content/lib'

import type { SiteFormatter } from '../site-formatter'

/** Returns an item's start: its schedule's, else its date. */
export const getStart = (item: ListingItem): string | undefined =>
  item.schedule?.start ?? item.date

/**
 * Returns the items with a start, grouped by the day they start in their own
 * zone, in order of start.
 */
export const groupByDay = (
  items: readonly ListingItem[],
): { day: string; items: ListingItem[] }[] => {
  const days = new Map<string, ListingItem[]>()
  for (const item of [...items].sort((a, b) =>
    (getStart(a) ?? '').localeCompare(getStart(b) ?? ''),
  )) {
    const start = getStart(item)
    if (!start) continue
    const day = getDayInZone(start, item.timezone)
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([day, items]) => ({ day, items }))
}

/**
 * Returns a day heading, with the page's formatter: the day as stored, never
 * shifted.
 */
export const formatDay = (day: string, format: SiteFormatter): string =>
  format.dateTime(new Date(`${day}T00:00:00.000Z`), {
    dateStyle: 'full',
    timeZone: 'UTC',
  })

/**
 * Returns a time of day, with the page's formatter, on the clock of the zone
 * given, else UTC's (an item with no zone keeps UTC's days), with the zone's
 * short name beside it: "7:00 PM CDT". Never on the renderer's clock, which
 * differs between the server and the browser.
 */
export const formatTime = (
  iso: string,
  format: SiteFormatter,
  timeZone = 'UTC',
): string =>
  format.dateTime(new Date(iso), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  })

/**
 * Returns the time something ends, as `formatTime` writes it, with the day
 * before it where that is not the day it starts on: "Sun, Jan 10, 1:30 PM
 * CST".
 */
export const formatEndTime = (
  start: string,
  end: string,
  format: SiteFormatter,
  timeZone = 'UTC',
): string =>
  getDayInZone(start, timeZone) === getDayInZone(end, timeZone)
    ? formatTime(end, format, timeZone)
    : format.dateTime(new Date(end), {
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        month: 'short',
        timeZone,
        timeZoneName: 'short',
        weekday: 'short',
      })

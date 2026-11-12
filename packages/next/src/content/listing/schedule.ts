import { dayInZone } from '@pravahaone/core/lib'
import type { ListingItem } from '@pravahaone/payload-content/lib'

/** Returns an item's start: its schedule's, else its date. */
export const startOf = (item: ListingItem): string | undefined =>
  item.schedule?.start ?? item.date

/**
 * Returns the items with a start, grouped by the day they start in their own
 * zone, in order of start.
 */
export const byDay = (
  items: readonly ListingItem[],
): { day: string; items: ListingItem[] }[] => {
  const days = new Map<string, ListingItem[]>()
  for (const item of [...items].sort((a, b) =>
    (startOf(a) ?? '').localeCompare(startOf(b) ?? ''),
  )) {
    const start = startOf(item)
    if (!start) continue
    const day = dayInZone(start, item.timeZone)
    days.set(day, [...(days.get(day) ?? []), item])
  }
  return [...days].map(([day, items]) => ({ day, items }))
}

/** A day heading, in the page's language: the day as stored, never shifted. */
export const formatDay = (day: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00.000Z`))

/**
 * A time of day, in the page's language: on the clock of the zone given,
 * else UTC's, as an item with no zone keeps UTC's days, with the zone's
 * short name beside it, "7:00 PM CDT". Never the
 * renderer's clock, which differs between the server and the browser.
 */
export const formatTime = (
  iso: string,
  locale: string,
  timeZone = 'UTC',
): string =>
  new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(iso))

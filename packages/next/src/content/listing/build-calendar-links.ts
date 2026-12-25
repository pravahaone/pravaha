import { getAbsoluteUrl } from '@pravahaone/core/env'

/** A calendar program the subscribe menu can name. */
export type CalendarKind =
  | 'apple'
  | 'google'
  | 'outlookPersonal'
  | 'outlookWork'

/** The addresses a calendar feed is subscribed to by. */
export type CalendarLinks = {
  google: string
  /** The feed itself, to copy into any other calendar program. */
  https: string
  outlookPersonal: string
  outlookWork: string
  /** The feed for a program that opens `webcal:`, as Apple Calendar does. */
  webcal: string
}

/**
 * Returns the addresses a visitor subscribes to a calendar feed by, from the
 * feed's `path` (`buildCalendarPath`) and the `name` Outlook fills in for it.
 * For a site that draws its own way to subscribe.
 */
export const buildCalendarLinks = (
  payload: Parameters<typeof getAbsoluteUrl>[0],
  path: string,
  name: string,
): CalendarLinks => {
  const https = getAbsoluteUrl(payload, path)
  const webcal = https.replace(/^https?:/, 'webcal:')
  // Encoded whole: a bare `&location=` would end the feed's address there.
  const feed = encodeURIComponent(webcal)
  const outlook = `/calendar/0/addfromweb?url=${feed}&name=${encodeURIComponent(name)}`
  return {
    google: `https://calendar.google.com/calendar/r?cid=${feed}`,
    https,
    outlookPersonal: `https://outlook.live.com${outlook}`,
    outlookWork: `https://outlook.office.com${outlook}`,
    webcal,
  }
}

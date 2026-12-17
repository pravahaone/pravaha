import Link from 'next/link'
import { getTimeZone, getTranslations } from 'next-intl/server'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import { getSiteFormatter } from '@pravahaone/next/content'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import {
  buildEventPath,
  getEventVenue,
} from '@pravahaone/payload-reservation/lib'
import type { Event } from '@pravahaone/payload-reservation/types'

/** Upcoming events, soonest first, each linking to its page. */
export async function EventList({
  country,
  events,
  locale,
}: {
  /**
   * The site's country (`getSiteCountry`), which dates are written in with
   * the page's language.
   */
  country?: string
  events: readonly Event[]
  locale: string
}) {
  const t = await getTranslations({ locale, namespace: 'reservation.event' })
  const format = await getSiteFormatter(locale, country)
  // The site's, where an event's venue is not in hand.
  const siteZone = await getTimeZone({ locale })
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('list.none')}</p>
  }
  return (
    <ul className="flex flex-col gap-4">
      {events.map((event) => {
        const location =
          event.location && typeof event.location === 'object'
            ? event.location
            : null
        // The earliest session's start, which the event keeps on every save;
        // its sessions are in the order they were entered.
        const start = event.startTime ?? event.sessions?.[0]?.startTime
        const { heldAt } = getEventVenue(event)
        return (
          <li className="flex flex-col gap-1" key={event.id}>
            <Link
              className="font-medium underline-offset-4 hover:underline"
              href={buildEventPath(locale, event.slug ?? '')}
            >
              {event.title}
            </Link>
            <span className="text-sm text-muted-foreground">
              {start
                ? // On the venue's clock, named, wherever the page is rendered.
                  format.dateTime(
                    new Date(start),
                    buildDateTimeFormatOptions(
                      {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      },
                      getLocationTimezone(location) ?? siteZone,
                    ),
                  )
                : ''}
              {heldAt ? ` · ${heldAt}` : ''}
              {(event.sessions?.length ?? 0) > 1
                ? ` · ${t('list.sessions', { count: event.sessions.length })}`
                : ''}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

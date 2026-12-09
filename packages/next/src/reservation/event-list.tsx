import Link from 'next/link'
import { getTimeZone, getTranslations } from 'next-intl/server'

import { formatDateTime } from '@pravahaone/core/lib'
import { timeZoneOf } from '@pravahaone/payload-location/lib'
import { eventPath, eventPlace } from '@pravahaone/payload-reservation/lib'
import type { Event } from '@pravahaone/payload-reservation/types'

/** Upcoming events, soonest first, each linking to its page. */
export async function EventList({
  events,
  locale,
}: {
  events: readonly Event[]
  locale: string
}) {
  const t = await getTranslations({ locale, namespace: 'reservation.event' })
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
        const first = event.sessions?.[0]
        const { heldAt } = eventPlace(event)
        return (
          <li className="flex flex-col gap-1" key={event.id}>
            <Link
              className="font-medium underline-offset-4 hover:underline"
              href={eventPath(locale, event.slug ?? '')}
            >
              {event.title}
            </Link>
            <span className="text-sm text-muted-foreground">
              {first
                ? // On the venue's clock, named, wherever the page is rendered.
                  formatDateTime(
                    first.startTime,
                    locale,
                    timeZoneOf(location) ?? siteZone,
                    {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    },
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

import { getTranslations } from 'next-intl/server'

import { CMSLink } from '../../link'
import { getSiteFormatter } from '../../site-formatter'
import type { ListingViewProps } from '../listing-view-props'
import { NoUpcomingEvents } from '../no-upcoming-events'
import { groupByDay, formatDay } from '../schedule'
import { ScheduleTimes } from '../schedule-times'
import { SubscribeMenu } from '../subscribe-menu'

/**
 * The calendar as an agenda: what is coming, day by day, each item with its
 * times, its link and where it is; the only view a phone is shown, and the
 * default. Beneath, where the collection has one, the calendar to subscribe
 * to, which stays when nothing is coming. Needs a schedule: the block offers it
 * only to collections that have one.
 */
export async function AgendaView({
  calendarLinks,
  calendars,
  country,
  items,
  locale,
}: ListingViewProps) {
  const t = await getTranslations({ locale, namespace: 'content.listing' })
  const format = await getSiteFormatter(locale, country)
  const menu = calendarLinks && (
    <SubscribeMenu calendars={calendars} links={calendarLinks} />
  )
  if (items.length === 0) {
    return (
      <div>
        <NoUpcomingEvents />
        {menu}
      </div>
    )
  }

  return (
    <div>
      <ol className="flex flex-col gap-6">
        {groupByDay(items).map(({ day, items }) => (
          <li key={day}>
            <h3 className="text-sm font-medium text-muted-foreground">
              <time dateTime={day}>{formatDay(day, format)}</time>
            </h3>
            <ul className="mt-2 flex flex-col divide-y">
              {items.map((item) => (
                <li
                  className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:gap-6"
                  key={`${item.collection}:${item.id}`}
                >
                  {item.schedule && (
                    <span className="w-32 shrink-0 text-sm text-muted-foreground tabular-nums">
                      <ScheduleTimes
                        allDay={t('allDay')}
                        format={format}
                        item={item}
                      />
                    </span>
                  )}
                  {item.href ? (
                    <CMSLink appearance="inline" url={item.href}>
                      {item.title}
                    </CMSLink>
                  ) : (
                    <span>{item.title}</span>
                  )}
                  {item.location && (
                    <span className="text-sm text-muted-foreground">
                      {item.location}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {menu}
    </div>
  )
}

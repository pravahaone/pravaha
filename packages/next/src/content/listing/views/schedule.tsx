import { getTranslations } from 'next-intl/server'

import { getDayInZone } from '@pravahaone/core/lib'

import { CMSLink } from '../../link'
import { getSiteFormatter } from '../../site-formatter'
import type { ListingItem, ListingViewProps } from '../listing-view-props'
import { groupByDay, formatDay } from '../schedule'
import { ScheduleTimes } from '../schedule-times'

/**
 * Returns how an activity of the location module is attended, where that is
 * not in person alone: its kind in a listing. Nothing for any other item.
 */
const getAttendance = (item: ListingItem): 'both' | 'online' | undefined =>
  item.collection === 'activities' &&
  (item.kind?.value === 'online' || item.kind?.value === 'both')
    ? item.kind.value
    : undefined

/**
 * Returns "Today" or "Tomorrow" in the page's language, capitalized as a
 * heading; nothing for a later day.
 */
const nearDay = (offset: number, locale: string): string | undefined => {
  if (offset !== 0 && offset !== 1) return undefined
  const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    offset,
    'day',
  )
  return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1)
}

/** Returns the whole days from one `YYYY-MM-DD` to another. */
const daysBetween = (from: string, to: string): number =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  )

/**
 * The schedule: a round of the coming days, today first, each day's items
 * at the times they fall on, written on the clock of the place they
 * happen, and an activity held online says so beside its location. A day
 * with nothing on is left out. Needs a schedule: the block offers it to
 * collections whose items carry one, a recurring collection's among them.
 */
export async function ScheduleView({
  country,
  items,
  locale,
}: ListingViewProps) {
  const format = await getSiteFormatter(locale, country)
  const words = await getTranslations({ locale, namespace: 'content.listing' })
  // Read only where an item needs it: a site may be without the module.
  const t = items.some(getAttendance)
    ? await getTranslations({ locale, namespace: 'location.attendance' })
    : undefined
  const now = new Date().toISOString()
  return (
    <ol className="flex flex-col gap-6">
      {groupByDay(items).map(({ day, items }) => {
        const today = getDayInZone(now, items[0]?.timezone)
        const near = nearDay(daysBetween(today, day), locale)
        return (
          <li key={day}>
            <h3 className="text-sm font-medium">
              {near && <span>{near} · </span>}
              <time
                aria-current={day === today ? 'date' : undefined}
                className="text-muted-foreground"
                dateTime={day}
              >
                {formatDay(day, format)}
              </time>
            </h3>
            <ul className="mt-2 flex flex-col divide-y">
              {items.map((item) => {
                const attendance = getAttendance(item)
                const place = [item.location, attendance && t?.(attendance)]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <li
                    className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:gap-6"
                    key={`${item.collection}:${item.id}`}
                  >
                    {item.schedule && (
                      <span className="w-32 shrink-0 text-sm text-muted-foreground tabular-nums">
                        <ScheduleTimes
                          allDay={words('allDay')}
                          format={format}
                          item={item}
                        />
                      </span>
                    )}
                    <span className="flex flex-col">
                      {item.href ? (
                        <CMSLink appearance="inline" url={item.href}>
                          {item.title}
                        </CMSLink>
                      ) : (
                        <span>{item.title}</span>
                      )}
                      {item.summary && (
                        <span className="text-sm text-muted-foreground">
                          {item.summary}
                        </span>
                      )}
                    </span>
                    {place && (
                      <span className="text-sm text-muted-foreground">
                        {place}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

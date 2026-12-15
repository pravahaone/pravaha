import { getDayInZone } from '@pravahaone/core/lib'

import { CMSLink } from '../../link'
import { getSiteFormatter } from '../../site-formatter'
import type { ListingViewProps } from '../listing-view-props'
import { groupByDay, formatDay, formatTime } from '../schedule'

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
 * happen. A day with nothing on is left out. Needs a schedule: the block
 * offers it to collections whose items carry one, a recurring
 * collection's among them.
 */
export async function ScheduleView({
  country,
  items,
  locale,
}: ListingViewProps) {
  const format = await getSiteFormatter(locale, country)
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
              {items.map((item) => (
                <li
                  className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:gap-6"
                  key={`${item.collection}:${item.id}`}
                >
                  {item.schedule && (
                    <span className="w-32 shrink-0 text-sm text-muted-foreground tabular-nums">
                      <time dateTime={item.schedule.start}>
                        {formatTime(item.schedule.start, format, item.timezone)}
                      </time>
                      {item.schedule.end && (
                        <>
                          {' – '}
                          <time dateTime={item.schedule.end}>
                            {formatTime(
                              item.schedule.end,
                              format,
                              item.timezone,
                            )}
                          </time>
                        </>
                      )}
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
                  {item.location && (
                    <span className="text-sm text-muted-foreground">
                      {item.location}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

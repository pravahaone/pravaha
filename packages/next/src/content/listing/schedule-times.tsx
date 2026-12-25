import { getDayInZone } from '@pravahaone/core/lib'
import type { ListingItem } from '@pravahaone/payload-content/lib'

import type { SiteFormatter } from '../site-formatter'
import { formatEndTime, formatTime } from './schedule'

/**
 * An item's times under the heading of the day it starts on: its start, and
 * its end where it has one, with the day where that is another day. An all-day
 * item has the words for one (`allDay`), or its days where it has more than
 * one, and no hours.
 */
export function ScheduleTimes({
  allDay,
  format,
  item: { schedule, timezone },
}: {
  allDay: string
  format: SiteFormatter
  item: Pick<ListingItem, 'schedule' | 'timezone'>
}) {
  if (!schedule) return null
  if (schedule.allDay) {
    const first = getDayInZone(schedule.start, timezone)
    const last = getDayInZone(schedule.end ?? schedule.start, timezone)
    return first === last
      ? allDay
      : format.dateTimeRange(new Date(first), new Date(last), {
          dateStyle: 'medium',
          timeZone: 'UTC',
        })
  }
  return (
    <>
      <time dateTime={schedule.start}>
        {formatTime(schedule.start, format, timezone)}
      </time>
      {schedule.end && (
        <>
          {' – '}
          <time dateTime={schedule.end}>
            {formatEndTime(schedule.start, schedule.end, format, timezone)}
          </time>
        </>
      )}
    </>
  )
}

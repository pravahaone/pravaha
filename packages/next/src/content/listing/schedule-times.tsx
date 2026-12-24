import type { ListingItem } from '@pravahaone/payload-content/lib'

import type { SiteFormatter } from '../site-formatter'
import { formatEndTime, formatTime } from './schedule'

/**
 * An item's times under the heading of the day it starts on: its start, and
 * its end where it has one, with the day where that is another day.
 */
export function ScheduleTimes({
  format,
  item: { schedule, timezone },
}: {
  format: SiteFormatter
  item: Pick<ListingItem, 'schedule' | 'timezone'>
}) {
  if (!schedule) return null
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

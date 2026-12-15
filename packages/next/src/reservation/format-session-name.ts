import type { useFormatter } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import type { CheckInSession } from '@pravahaone/payload-reservation/lib'

/**
 * Returns a session's name as a desk button shows it: its label and day
 * where it has a label, else its day and time, in the formatter's language
 * and on the venue's clock (`timeZone`, the event's location's).
 */
export const formatSessionName = (
  session: CheckInSession,
  format: ReturnType<typeof useFormatter>,
  timeZone: string,
): string =>
  session.label
    ? `${session.label} · ${format.dateTime(
        new Date(session.startTime),
        buildDateTimeFormatOptions(
          {
            day: 'numeric',
            month: 'short',
            weekday: 'short',
          },
          timeZone,
        ),
      )}`
    : format.dateTime(
        new Date(session.startTime),
        buildDateTimeFormatOptions(
          {
            dateStyle: 'medium',
            timeStyle: 'short',
          },
          timeZone,
        ),
      )

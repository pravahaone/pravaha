import type { useFormatter } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import type { CheckInSession } from '@pravahaone/payload-reservation/lib'

import { formatSessionDays, formatSessionStart } from './format-session-time'

const LABELED = { day: 'numeric', month: 'short', weekday: 'short' } as const

/**
 * Returns a session's name as a desk button shows it: its label and day
 * where it has a label, else its day and time, in the formatter's language
 * and on the venue's clock (`timeZone`, the event's location's). An all-day
 * session has its days and no time.
 */
export const formatSessionName = (
  session: CheckInSession,
  format: ReturnType<typeof useFormatter>,
  timeZone: string,
): string => {
  if (!session.label) return formatSessionStart(session, format, timeZone)
  const day =
    formatSessionDays(session, format, LABELED) ??
    format.dateTime(
      new Date(session.startTime),
      buildDateTimeFormatOptions(LABELED, timeZone),
    )
  return `${session.label} · ${day}`
}

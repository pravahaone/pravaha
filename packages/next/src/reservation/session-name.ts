import { formatDateTime } from '@pravahaone/core/lib'
import type { CheckInSession } from '@pravahaone/payload-reservation/lib'

/**
 * A session as a desk button names it: its label and day where it has a
 * label, else its day and time, in the desk's language and on the venue's
 * clock (`timeZone`, the event's location's).
 */
export const sessionName = (
  session: CheckInSession,
  locale: string,
  timeZone: string,
): string =>
  session.label
    ? `${session.label} · ${formatDateTime(
        session.startTime,
        locale,
        timeZone,
        {
          day: 'numeric',
          month: 'short',
          weekday: 'short',
        },
      )}`
    : formatDateTime(session.startTime, locale, timeZone, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })

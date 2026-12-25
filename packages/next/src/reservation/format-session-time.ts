import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import type { SiteFormatter } from '@pravahaone/next/content'
import {
  getSessionDays,
  type SessionDays,
} from '@pravahaone/payload-reservation/lib'

type SessionTime = SessionDays & { endTime?: null | string; startTime: string }
type DateStyle = 'full' | 'medium'
type DayOptions = {
  dateStyle?: DateStyle
  day?: 'numeric'
  month?: 'short'
  weekday?: 'short'
}

/**
 * Returns an all-day session's day or days, with no hours; undefined for a
 * session with hours. A day is the same one in every time zone.
 */
export const formatSessionDays = (
  session: SessionDays,
  format: SiteFormatter,
  options: DayOptions,
): string | undefined => {
  const days = getSessionDays([session])
  return (
    days &&
    format.dateTimeRange(
      new Date(days.first),
      new Date(days.last),
      buildDateTimeFormatOptions(options, 'UTC'),
    )
  )
}

/**
 * Returns the day and time a session starts, on the venue's clock
 * (`timeZone`); an all-day session's days.
 */
export const formatSessionStart = (
  session: SessionTime,
  format: SiteFormatter,
  timeZone: string,
  dateStyle: DateStyle = 'medium',
): string =>
  formatSessionDays(session, format, { dateStyle }) ??
  format.dateTime(
    new Date(session.startTime),
    buildDateTimeFormatOptions({ dateStyle, timeStyle: 'short' }, timeZone),
  )

/**
 * Returns a session from its start to its end, on the venue's clock
 * (`timeZone`); an all-day session's days.
 */
export const formatSessionSpan = (
  session: SessionTime,
  format: SiteFormatter,
  timeZone: string,
  dateStyle: DateStyle = 'medium',
): string =>
  formatSessionDays(session, format, { dateStyle }) ??
  format.dateTimeRange(
    new Date(session.startTime),
    new Date(session.endTime ?? session.startTime),
    buildDateTimeFormatOptions({ dateStyle, timeStyle: 'short' }, timeZone),
  )

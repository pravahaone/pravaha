import { getDayInZone, getInstantInZone } from '@pravahaone/core/lib'

/** Returns now as a `datetime-local` input reads it, on a zone's clock. */
export const formatNowInTimezone = (timeZone: string) => {
  const now = new Date()
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  }).format(now)
  return `${getDayInZone(now, timeZone)}T${time}`
}

/** Returns the instant a `datetime-local` value names on a zone's clock. */
export const parseDateTimeLocalInTimezone = (
  value: string,
  timeZone: string,
): string =>
  getInstantInZone(
    value.slice(0, 10),
    value.slice(11, 16),
    timeZone,
  ).toISOString()

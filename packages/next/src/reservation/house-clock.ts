import { dayInZone, instantInZone } from '@pravahaone/core/lib'

/** Now, as a `datetime-local` input reads it, on a zone's clock. */
export const nowOnClock = (timeZone: string) => {
  const now = new Date()
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  }).format(now)
  return `${dayInZone(now, timeZone)}T${time}`
}

/** A `datetime-local` value read on a zone's clock, as an instant. */
export const onClock = (value: string, timeZone: string): string =>
  instantInZone(value.slice(0, 10), value.slice(11, 16), timeZone).toISOString()

import type { useTranslations } from 'next-intl'

const STATUS_KEYS = {
  attended: 'status.attended',
  cancelled: 'status.cancelled',
  confirmed: 'status.confirmed',
  pending: 'status.pending',
  waitlisted: 'status.waitlisted',
} as const satisfies Record<string, string>

/**
 * Returns a registration's status in the visitor's language; a value the
 * list does not know is shown as stored. `t` is the `reservation.registrations`
 * translator.
 */
export const formatRegistrationStatus = (
  status: string,
  t: ReturnType<typeof useTranslations<'reservation.registrations'>>,
): string =>
  status in STATUS_KEYS
    ? t(STATUS_KEYS[status as keyof typeof STATUS_KEYS])
    : status

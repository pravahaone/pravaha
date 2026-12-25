'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import {
  reportIncorrectBooking,
  type LinkedBooking,
} from '@pravahaone/payload-reservation/api'
import { getSessionDays } from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'

import { formatSessionSpan } from './format-session-time'

/**
 * The bookings a related person made with the member as a linked guest:
 * what and where, when, the member's own row, who made it, and a way to
 * tell staff that it is not right. Only the member who made a booking, or
 * staff, changes it, so nothing here does.
 */
export const LinkedBookings = ({
  bookings,
  collection,
}: {
  bookings: null | readonly LinkedBooking[]
  collection: 'reservations' | 'registrations'
}) => {
  const t = useTranslations('reservation.linked')
  const tCommon = useTranslations('reservation.common')
  const tStatus = useTranslations(
    collection === 'registrations'
      ? 'reservation.registrations.status'
      : 'reservation.stays.status',
  )
  const refusal = useRefusalMessage()
  const format = useSiteFormatter()
  const siteZone = useTimeZone() ?? 'UTC'
  const [reported, setReported] = useState<(number | string)[]>([])
  const report = useMutation({
    mutationFn: async (id: number | string) => {
      const outcome = await reportIncorrectBooking(collection, id)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
      return id
    },
    onSuccess: (id) => setReported((done) => [...done, id]),
  })
  if (!bookings || bookings.length === 0) return null

  return (
    <SettingsCard
      description={t('description')}
      title={collection === 'registrations' ? t('registrations') : t('stays')}
    >
      <ul className="flex flex-col gap-3">
        {bookings.map((booking) => {
          const place =
            collection === 'registrations'
              ? booking.event?.location
              : booking.location
          const timeZone = getLocationTimezone(place) ?? siteZone
          const days = getSessionDays(booking.sessions ?? [])
          const span =
            collection === 'registrations'
              ? formatSessionSpan(
                  { ...booking, firstDay: days?.first, lastDay: days?.last },
                  format,
                  timeZone,
                )
              : format.dateTimeRange(
                  new Date(booking.startTime),
                  new Date(booking.endTime ?? booking.startTime),
                  buildDateTimeFormatOptions({ dateStyle: 'medium' }, timeZone),
                )
          const where =
            place && typeof place === 'object'
              ? ((place as { name?: string }).name ?? null)
              : null
          return (
            <li className="flex flex-col gap-1 text-sm" key={booking.id}>
              <span>
                <span className="font-medium">
                  {collection === 'registrations'
                    ? (booking.event?.title ?? '')
                    : (where ?? '')}
                </span>
                <span className="text-muted-foreground">
                  {' · '}
                  {span}
                  {collection === 'registrations' && where ? ` · ${where}` : ''}
                  {tStatus.has(booking.status)
                    ? ` · ${tStatus(booking.status)}`
                    : ''}
                </span>
              </span>
              <span className="text-muted-foreground">
                {t('registeredBy', { name: booking.registeredBy })}
                {booking.party.length > 0
                  ? ` · ${booking.party.map((row) => row.name).join(', ')}`
                  : ''}
              </span>
              {reported.includes(booking.id) ? (
                <p className="text-muted-foreground">{t('reported')}</p>
              ) : (
                <Button
                  className="self-start"
                  disabled={report.isPending}
                  onClick={() => report.mutate(booking.id)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {t('notRight')}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <FormStatus
        error={getFormErrorMessage(report.error, tCommon('unreachable'))}
      />
    </SettingsCard>
  )
}

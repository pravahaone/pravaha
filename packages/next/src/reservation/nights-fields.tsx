'use client'

import { useTranslations } from 'next-intl'

import { Field, FieldLabel } from '@pravahaone/ui/components/ui/field'
import { Input } from '@pravahaone/ui/components/ui/input'

/**
 * The nights a bed booked with a registration covers, where the event lets
 * the guest change them: arrival and departure, each showing the event's own
 * until moved, earlier or later. Each offers only the days the server takes
 * (`bounds`, from `getStayDayBounds`). The same on the member's form and the
 * visitor's.
 */
export const NightsFields = ({
  bounds,
  checkIn,
  checkOut,
  idPrefix,
  nights,
  onChange,
}: {
  /** The earliest and latest day of each field; null where none is known. */
  bounds: null | {
    checkIn: { max: string; min: string }
    checkOut: { max: string; min: string }
  }
  /** The guest's arrival, an ISO date; empty is the event's. */
  checkIn: string
  /** The guest's departure, an ISO date; empty is the event's. */
  checkOut: string
  idPrefix: string
  /** The event's own nights for the sessions chosen. */
  nights: { checkIn: string; checkOut: string }
  onChange: (part: 'checkIn' | 'checkOut', day: string) => void
}) => {
  const t = useTranslations('reservation.registrations.form')
  return (
    <div className="flex flex-wrap gap-4">
      <Field className="w-auto">
        <FieldLabel htmlFor={`${idPrefix}-check-in`}>{t('checkIn')}</FieldLabel>
        <Input
          id={`${idPrefix}-check-in`}
          max={bounds?.checkIn.max}
          min={bounds?.checkIn.min}
          onChange={(event) => onChange('checkIn', event.target.value)}
          type="date"
          value={checkIn || nights.checkIn}
        />
      </Field>
      <Field className="w-auto">
        <FieldLabel htmlFor={`${idPrefix}-check-out`}>
          {t('checkOut')}
        </FieldLabel>
        <Input
          id={`${idPrefix}-check-out`}
          max={bounds?.checkOut.max}
          min={bounds?.checkOut.min}
          onChange={(event) => onChange('checkOut', event.target.value)}
          type="date"
          value={checkOut || nights.checkOut}
        />
      </Field>
    </div>
  )
}

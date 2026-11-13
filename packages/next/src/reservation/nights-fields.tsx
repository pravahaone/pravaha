'use client'

import { useTranslations } from 'next-intl'

import { Field, FieldLabel } from '@pravahaone/ui/components/ui/field'
import { Input } from '@pravahaone/ui/components/ui/input'

/**
 * The nights a bed booked with a registration covers, where the event lets
 * the guest extend them: arrival no later than the event's first night,
 * departure no earlier than its last, each showing the event's own until
 * moved. The same on the member's form and the visitor's.
 */
export const NightsFields = ({
  checkIn,
  checkOut,
  idPrefix,
  nights,
  onChange,
}: {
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
          max={nights.checkIn || undefined}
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
          min={nights.checkOut || undefined}
          onChange={(event) => onChange('checkOut', event.target.value)}
          type="date"
          value={checkOut || nights.checkOut}
        />
      </Field>
    </div>
  )
}

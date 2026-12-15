'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import {
  COUNTER_PAYMENT_METHODS,
  isPaymentReferenceRequired,
  type CounterPaymentMethod,
} from '@pravahaone/payload-payment/lib'
import {
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import { Input } from '@pravahaone/ui/components/ui/input'
import {
  NativeSelect,
  NativeSelectOption,
} from '@pravahaone/ui/components/ui/native-select'

/** The methods whose reference field has a prompt of its own. */
const REFERENCE_PROMPTS: Partial<Record<CounterPaymentMethod, string>> = {
  check: 'reference_check',
  paypal: 'reference_paypal',
  zelle: 'reference_zelle',
}

/**
 * Money taken at a desk, as typed: the amount in the currency's units, the
 * method, and the reference the method asks for.
 */
export type CheckInPayment = {
  amount: string
  method: CounterPaymentMethod
  reference: string
}

/**
 * The desk's "take money" form, the event desk's and the house desk's: the
 * amount, offered as `initialAmount`, the method taken at a counter, and
 * the reference that method asks for (required for a check). `onTake`
 * records it and answers `true` when it was taken, and the amount empties;
 * the bounds and the wording of the result are the caller's.
 */
export const CheckInPaymentForm = ({
  initialAmount,
  note,
  onTake,
  pending,
}: {
  initialAmount: string
  /** A line under the form, the whole width. */
  note?: ReactNode
  onTake: (payment: CheckInPayment) => Promise<boolean>
  pending: boolean
}) => {
  const t = useTranslations('reservation.checkIn')
  // The method decides what the reference is called and whether it is
  // required, so the three are one form.
  const form = usePravahaForm({
    defaultValues: {
      amount: initialAmount,
      method: 'cash' as CounterPaymentMethod,
      reference: '',
    },
    onSubmit: async ({ formApi, value }) => {
      if (await onTake(value)) formApi.setFieldValue('amount', '')
    },
  })
  const { method } = useFormValues(form)

  return (
    <form.AppForm>
      <form.FormRoot className="mt-4 flex flex-wrap items-end gap-3 text-sm">
        <form.Field name="amount">
          {(field) => (
            <label className="flex flex-col gap-1">
              <span>{t('amount')}</span>
              <Input
                className="w-28"
                inputMode="decimal"
                min={0}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                required
                step="any"
                type="number"
                value={field.state.value}
              />
            </label>
          )}
        </form.Field>
        <form.Field name="method">
          {(field) => (
            <label className="flex flex-col gap-1">
              <span>{t('method')}</span>
              <NativeSelect
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) =>
                  field.handleChange(event.target.value as CounterPaymentMethod)
                }
                value={field.state.value}
              >
                {COUNTER_PAYMENT_METHODS.map((option) => (
                  <NativeSelectOption key={option} value={option}>
                    {t(`method_${option}` as never)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          )}
        </form.Field>
        <form.Field name="reference">
          {(field) => (
            <label className="flex flex-col gap-1">
              <span>
                {t((REFERENCE_PROMPTS[method] ?? 'reference') as never)}
              </span>
              <Input
                className="w-40"
                maxLength={120}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                required={isPaymentReferenceRequired(method)}
                type="text"
                value={field.state.value}
              />
            </label>
          )}
        </form.Field>
        <form.SubmitButton
          disabled={pending}
          pendingLabel={t('recordPayment')}
          size="sm"
        >
          {t('recordPayment')}
        </form.SubmitButton>
        {note ? (
          <p className="basis-full text-muted-foreground">{note}</p>
        ) : null}
      </form.FormRoot>
    </form.AppForm>
  )
}

'use client'

import { useTranslations } from 'next-intl'

import { useFormattingLocale } from '@pravahaone/next/content'
import {
  PaymentWays,
  ReportedPayment,
  PaymentReportForm,
} from '@pravahaone/next/payment'
import {
  formatAmount,
  filterPaymentInstructions,
  PAYMENT_METHODS,
  type PaymentInstruction,
  type PaymentMethod,
} from '@pravahaone/payload-payment/lib'
import type { BookingPayment } from '@pravahaone/payload-reservation/api'

/** The `reservation.money` translator, handed to the helper below. */
type Translate = ReturnType<typeof useTranslations<'reservation.money'>>

/**
 * Returns a payment method's name as a member reads it: the module's
 * message for the value, else the English label the method list carries
 * for the admin panel.
 */
const paymentMethodLabel = (method: string, t: Translate): string => {
  const key = `methods.${method}` as Parameters<Translate>[0]
  return t.has(key)
    ? t(key)
    : (PAYMENT_METHODS.find((candidate) => candidate.value === method)?.label ??
        method)
}

/**
 * The payment instructions for a booking settled outside the processor:
 * what is owing, and the organization's instructions for the method the
 * member declared, or for every method when they declared none. Renders
 * nothing when nothing is owing or there are no instructions.
 */
export const HowToPay = ({
  currency,
  declared,
  instructions,
  owing,
}: {
  currency: string
  declared?: null | string
  instructions: readonly PaymentInstruction[]
  locale: string
  /** In the smallest unit of the currency. */
  owing: number
}) => {
  const t = useTranslations('reservation.money')
  const formatAs = useFormattingLocale()
  const rows = filterPaymentInstructions(
    instructions,
    declared as PaymentMethod,
  )
  if (owing <= 0 || rows.length === 0) return null
  return (
    <div className="w-full rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <p className="font-medium">
        {t('owing', { amount: formatAmount(owing, currency, formatAs) })}
      </p>
      <div className="mt-1">
        <PaymentWays
          heading={(row) =>
            t('methodHeading', {
              // A row of kind "other" carries its own name.
              method:
                row.method === 'other'
                  ? row.label
                  : paymentMethodLabel(row.method, t),
            })
          }
          rows={rows}
        />
      </div>
    </div>
  )
}

/**
 * The optional "how will you pay?" of a booking settled outside the
 * processor: the methods the organization takes, or no answer. Nothing
 * when the price is not settled on arrival or no method is offered.
 */
export const DeclaredMethodField = ({
  id,
  instructions,
  onChange,
  pricing,
  value,
}: {
  id: string
  instructions: readonly PaymentInstruction[]
  onChange: (method: string) => void
  pricing?: { mode?: null | string; settlement?: null | string } | null
  value: string
}) => {
  const t = useTranslations('reservation.money')
  if (
    !pricing?.mode ||
    pricing.mode === 'free' ||
    pricing.mode === 'inherit' ||
    (pricing.settlement ?? 'on-arrival') !== 'on-arrival' ||
    instructions.length === 0
  ) {
    return null
  }
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium" htmlFor={id}>
        {t('declare.label')}
      </label>
      <select
        className="rounded-md border px-3 py-2 text-sm"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">{t('declare.later')}</option>
        {instructions.map((row) => (
          <option key={row.method} value={row.method}>
            {paymentMethodLabel(row.method, t)}
          </option>
        ))}
      </select>
      <p className="text-sm text-muted-foreground">{t('declare.hint')}</p>
    </div>
  )
}

/**
 * A booking's money outside the processor, as its member reads it: while
 * a payment they reported waits for the bank, what they said and a way to
 * take it back; while it owes on arrival, how to pay and the form to say
 * they have (a Zelle's number, a check's details). `target` is the payments
 * inbox's name for the kind of booking.
 */
export const OfflinePayment = ({
  currency,
  id,
  instructions,
  locale,
  onChanged,
  payment,
  target,
}: {
  currency: string
  id: number | string
  instructions: readonly PaymentInstruction[]
  locale: string
  /** Called once a report is made or taken back: the booking's status moved. */
  onChanged: () => void
  payment: BookingPayment | null | undefined
  target: string
}) => {
  if (payment?.status === 'reported') {
    return (
      <ReportedPayment
        locale={locale}
        onWithdrawn={onChanged}
        report={payment.report}
      />
    )
  }
  if (payment?.status !== 'due' || payment.settlement !== 'on-arrival') {
    return null
  }
  const owing = (payment.amountAgreed ?? 0) - (payment.amountPaid ?? 0)
  return (
    <>
      <HowToPay
        currency={payment.currency ?? currency}
        declared={payment.declaredMethod}
        instructions={instructions}
        locale={locale}
        owing={owing}
      />
      <PaymentReportForm
        currency={payment.currency ?? currency}
        doc={id}
        instructions={instructions}
        locale={locale}
        onReported={onChanged}
        owing={owing}
        target={target}
      />
    </>
  )
}

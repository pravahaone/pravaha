'use client'

import { useId, useState } from 'react'
import { useTranslations } from 'next-intl'

import { useRefusalMessage } from '@pravahaone/core/react'
import { useFormattingLocale } from '@pravahaone/next/content'
import {
  REPORT_METHODS,
  reportPayment,
  type PaymentReportView,
  type ReportMethod,
} from '@pravahaone/payload-payment/api'
import { formatAmount, minorOf, typedOf } from '@pravahaone/payload-payment/lib'
import {
  refuseForm,
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'

/**
 * "Paid by Zelle or check? Tell us": the member's report of a payment sent
 * outside the processor, toward a record of theirs (`doc`) or as a gift.
 * A Zelle asks for its transaction number and, optionally, the name on the
 * account it came from; a check for its number, its bank's routing number,
 * the last four digits of its account and its date, never the whole
 * account number. Offers the methods among Zelle and check that the
 * organization takes here (`instructions`), and nothing when it takes
 * neither. The amount starts at what is owing; a gift's is the member's
 * to say. Sent over what is owing, it asks whether the rest is a gift,
 * which staff confirm when they split it. The server checks everything
 * again and names what it refused.
 */
export const ReportPayment = ({
  currency,
  details,
  doc,
  gift = false,
  instructions,
  onReported,
  owing,
  target,
}: {
  currency: string
  /** What the record's module keeps with the report: where a gift is for. */
  details?: Record<string, unknown>
  /** The record it is toward; none for a gift. */
  doc?: number | string
  /** Worded as a gift rather than a payment toward something. */
  gift?: boolean
  /** The ways the organization takes for this purpose, by method: the worded instructions, or a page's own list. */
  instructions: readonly { method: string }[]
  locale: string
  onReported?: (report: PaymentReportView) => void
  /** What is still owing, in the smallest unit; the amount starts there. */
  owing?: null | number
  /** The module's name for what it is toward. */
  target: string
}) => {
  const t = useTranslations('payment.report')
  const formatAs = useFormattingLocale()
  const tm = useTranslations('payment.methods')
  const refusal = useRefusalMessage()
  const id = useId()
  const [sent, setSent] = useState(false)
  // Toward a record that owes, whether the amount typed is more than that,
  // in minor units as the report is sent.
  const over = (amount: string) =>
    !gift &&
    Boolean(owing && owing > 0) &&
    (minorOf(amount, currency) ?? 0) > owing!
  const methods = REPORT_METHODS.filter((method) =>
    instructions.some((row) => row.method === method),
  )
  const form = usePravahaForm({
    defaultValues: {
      accountLast4: '',
      amount: owing && owing > 0 ? typedOf(owing, currency) : '',
      bank: '',
      checkNumber: '',
      method: (methods[0] ?? 'zelle') as ReportMethod,
      payerName: '',
      reference: '',
      restIsGift: false,
      routing: '',
      writtenOn: '',
    },
    onSubmit: async ({ formApi, value }) => {
      setSent(false)
      try {
        const outcome = await reportPayment({
          amount: minorOf(value.amount, currency) ?? 0,
          ...(value.method === 'check'
            ? {
                check: {
                  accountLast4: value.accountLast4,
                  bank: value.bank || undefined,
                  number: value.checkNumber,
                  routing: value.routing,
                  writtenOn: value.writtenOn,
                },
              }
            : {
                payerName: value.payerName || undefined,
                reference: value.reference,
              }),
          details,
          doc,
          method: value.method,
          ...(over(value.amount) && value.restIsGift
            ? { restIsGift: true }
            : {}),
          target,
        })
        if (!outcome.ok) {
          refuseForm(formApi, refusal(outcome.refused, t('failed')))
          return
        }
        setSent(true)
        onReported?.(outcome.result)
      } catch {
        refuseForm(formApi, t('failed'))
      }
    },
  })
  const { amount, method } = useFormValues(form)
  if (methods.length === 0) return null

  return (
    <details className="w-full rounded-md border px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium">
        {gift ? t('giftHeading') : t('heading')}
      </summary>
      <p className="mt-2 text-muted-foreground">
        {gift ? t('giftIntro') : t('intro')}
      </p>
      <form.AppForm>
        <form.FormRoot className="mt-3 flex flex-col gap-3">
          {methods.length > 1 ? (
            <form.AppField name="method">
              {(field) => (
                <field.SelectField
                  id={`${id}-method`}
                  label={t('method')}
                  options={methods.map((value) => ({
                    label: tm(value),
                    value,
                  }))}
                />
              )}
            </form.AppField>
          ) : null}
          <form.AppField name="amount">
            {(field) => (
              <field.TextField
                description={
                  owing && owing > 0
                    ? formatAmount(owing, currency, formatAs)
                    : undefined
                }
                id={`${id}-amount`}
                inputMode="decimal"
                label={t('amount')}
                min={0}
                required
                step="any"
                type="number"
              />
            )}
          </form.AppField>
          {over(amount) ? (
            <form.AppField name="restIsGift">
              {(field) => (
                <field.CheckboxField>{t('restIsGift')}</field.CheckboxField>
              )}
            </form.AppField>
          ) : null}
          {method === 'zelle' ? (
            <>
              <form.AppField name="reference">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    description={t('zelleNumberHint')}
                    id={`${id}-reference`}
                    label={t('zelleNumber')}
                    maxLength={40}
                    required
                  />
                )}
              </form.AppField>
              <form.AppField name="payerName">
                {(field) => (
                  <field.TextField
                    autoComplete="name"
                    id={`${id}-payer`}
                    label={t('payerName')}
                    maxLength={120}
                  />
                )}
              </form.AppField>
            </>
          ) : (
            <>
              <form.AppField name="checkNumber">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    id={`${id}-check`}
                    inputMode="numeric"
                    label={t('checkNumber')}
                    maxLength={12}
                    required
                  />
                )}
              </form.AppField>
              <form.AppField name="routing">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    description={t('routingHint')}
                    id={`${id}-routing`}
                    inputMode="numeric"
                    label={t('routing')}
                    maxLength={9}
                    pattern="[0-9]{9}"
                    required
                  />
                )}
              </form.AppField>
              <form.AppField name="accountLast4">
                {(field) => (
                  <field.TextField
                    autoComplete="off"
                    description={t('accountLast4Hint')}
                    id={`${id}-last4`}
                    inputMode="numeric"
                    label={t('accountLast4')}
                    maxLength={4}
                    pattern="[0-9]{4}"
                    required
                  />
                )}
              </form.AppField>
              <form.AppField name="writtenOn">
                {(field) => (
                  <field.TextField
                    id={`${id}-date`}
                    label={t('writtenOn')}
                    required
                    type="date"
                  />
                )}
              </form.AppField>
              <form.AppField name="bank">
                {(field) => (
                  <field.TextField
                    id={`${id}-bank`}
                    label={t('bank')}
                    maxLength={80}
                  />
                )}
              </form.AppField>
            </>
          )}
          <form.FormMessage notice={sent ? t('thanks') : null} />
          <div>
            <form.SubmitButton pendingLabel={t('submitting')} size="sm">
              {t('submit')}
            </form.SubmitButton>
          </div>
        </form.FormRoot>
      </form.AppForm>
    </details>
  )
}

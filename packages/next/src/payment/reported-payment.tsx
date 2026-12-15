'use client'

import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useReaderZone,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import {
  withdrawPaymentReport,
  type PaymentReportView,
} from '@pravahaone/payload-payment/api'
import { usePaymentReport } from '@pravahaone/payload-payment/client/react'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * What a record shows while a payment its member reported is open: what
 * they said they sent, and that it shows as paid once the bank has it (a
 * check, once deposited), with a way to take it back. `report` is the
 * report or its id, as the record holds it; nothing once it is no longer
 * open.
 */
export const ReportedPayment = ({
  onWithdrawn,
  report,
}: {
  locale: string
  onWithdrawn?: () => void
  report: null | number | PaymentReportView | string | undefined
}) => {
  const t = useTranslations('payment.report')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage()
  const zone = useReaderZone(useTimeZone())
  const fetched = usePaymentReport(
    typeof report === 'object' ? null : (report ?? null),
  )
  const shown = typeof report === 'object' && report ? report : fetched
  const withdraw = useMutation({
    mutationFn: async (id: number | string) => {
      const outcome = await withdrawPaymentReport(id)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
    },
    onSuccess: () => onWithdrawn?.(),
  })
  const open = shown?.status === 'open' && !withdraw.isSuccess
  const status = (
    <FormStatus
      error={getFormErrorMessage(withdraw.error, t('failed'))}
      notice={withdraw.isSuccess ? t('withdrawn') : null}
    />
  )
  if (!shown || !open) return status
  const values = {
    amount: formatAmount(shown.amount, shown.currency, formatAs),
    date: format.dateTime(
      new Date(shown.createdAt),
      buildDateTimeFormatOptions(
        {
          dateStyle: 'medium',
        },
        zone,
      ),
    ),
    reference: shown.reference ?? '',
  }
  return (
    <div className="flex w-full flex-col gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <p>
        {shown.method === 'zelle'
          ? t('zelleSent', values)
          : t('checkSent', values)}
      </p>
      <div>
        <Button
          disabled={withdraw.isPending}
          onClick={() => withdraw.mutate(shown.id)}
          size="sm"
          variant="outline"
        >
          {withdraw.isPending ? t('withdrawing') : t('withdraw')}
        </Button>
      </div>
      {status}
    </div>
  )
}

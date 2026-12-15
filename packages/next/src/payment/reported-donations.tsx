'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useReaderZone,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { withdrawPaymentReport } from '@pravahaone/payload-payment/api'
import {
  getOpenPaymentReportsKey,
  useOpenPaymentReports,
} from '@pravahaone/payload-payment/client/react'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The donations a member reported sending by Zelle or check that the bank has
 * not shown yet: a donation has no record until its money arrives, so this is
 * where the member sees it, learns when its number was not found, and
 * takes one back. Nothing when there are none.
 */
export const ReportedDonations = ({
  member,
  target,
}: {
  locale: string
  member: null | number | string | undefined
  /** The payments inbox's name for donations. */
  target: string
}) => {
  const t = useTranslations('payment.report')
  const tm = useTranslations('payment.methods')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage()
  const zone = useReaderZone(useTimeZone())
  const queryClient = useQueryClient()
  const reports = useOpenPaymentReports({ member, target })
  const withdraw = useMutation({
    mutationFn: async (id: number | string) => {
      const outcome = await withdrawPaymentReport(id)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: getOpenPaymentReportsKey(member, target),
      }),
  })
  const status = (
    <FormStatus
      error={getFormErrorMessage(withdraw.error, t('failed'))}
      notice={withdraw.isSuccess ? t('withdrawn') : null}
    />
  )
  if (!reports?.length) return status
  return (
    <section className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium">{t('donationsOnTheWay')}</h3>
      <ul className="flex flex-col gap-2">
        {reports.map((report) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2"
            key={report.id}
          >
            <span>
              {report.notFoundAt
                ? t('donationNotFound', {
                    amount: formatAmount(
                      report.amount,
                      report.currency,
                      formatAs,
                    ),
                    date: format.dateTime(
                      new Date(report.createdAt),
                      buildDateTimeFormatOptions(
                        {
                          dateStyle: 'medium',
                        },
                        zone,
                      ),
                    ),
                    reference: report.reference ?? '',
                  })
                : t('donationOnTheWay', {
                    amount: formatAmount(
                      report.amount,
                      report.currency,
                      formatAs,
                    ),
                    date: format.dateTime(
                      new Date(report.createdAt),
                      buildDateTimeFormatOptions(
                        {
                          dateStyle: 'medium',
                        },
                        zone,
                      ),
                    ),
                    method: tm(report.method),
                  })}
            </span>
            <Button
              disabled={withdraw.isPending}
              onClick={() => withdraw.mutate(report.id)}
              size="sm"
              variant="outline"
            >
              {withdraw.isPending ? t('withdrawing') : t('withdraw')}
            </Button>
          </li>
        ))}
      </ul>
      {status}
    </section>
  )
}

'use client'

import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import { cancelVisitorStay } from '@pravahaone/payload-reservation/api'
import { useVisitorStay } from '@pravahaone/payload-reservation/client/react'
import { getPaymentTiming } from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { toast } from '@pravahaone/ui/components/feedback/toast-region'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'

import { CancelConfirm } from './cancel-confirm'
import { HowToPay } from './how-to-pay'
import { formatPaymentLabel } from './price-chooser'
import {
  CANCELLABLE_STATUSES,
  STATUS_BADGE_VARIANTS,
  STATUS_KEYS,
} from './reservations-section'

/**
 * A visitor's stay, opened by the link its mails carry: the nights on the
 * house's clock, the house, how many stay, the status and the money, how to
 * pay what is owed on arrival, and a cancel button while the window allows.
 * The link's key stands in for the account they do not have; any other
 * change is made by the coordinators.
 */
export function VisitorStaySection({
  currency,
  locale,
  stayId,
  stayKey,
}: {
  /**
   * The plugin's currency (`getReservationOptions(payload).currency`), for
   * money that names none.
   */
  currency: string
  locale: string
  stayId: string
  stayKey: string
}) {
  const t = useTranslations('reservation.stays')
  const tCommon = useTranslations('reservation.common')
  const tMoney = useTranslations('reservation.money')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  // The site's, the request's zone, where the house names none.
  const siteZone = useTimeZone() ?? 'UTC'
  const refusal = useRefusalMessage()
  const { failed, refresh, stay } = useVisitorStay(stayId, stayKey, locale)
  const instructions = usePaymentInstructions({ locale, purpose: 'bookings' })
  const cancel = useMutation({
    mutationFn: async () => {
      const outcome = await cancelVisitorStay(stayId, stayKey)
      if (!outcome.ok) {
        throw new FormRefusal(
          refusal(outcome.refused, t('notices.cancelFailed')),
        )
      }
    },
    onSuccess: async () => {
      await refresh()
      toast(t('notices.cancelled'))
    },
  })

  const status = stay?.status ?? ''
  const payment = stay?.payment
  const owing = (payment?.amountAgreed ?? 0) - (payment?.amountPaid ?? 0)
  const money = formatPaymentLabel(payment, tMoney, formatAs, currency)
  const timing = getPaymentTiming(payment)

  return (
    <SettingsCard
      description={t('visitor.description')}
      title={t('visitor.title')}
    >
      {failed ? (
        <p className="text-sm text-muted-foreground">{t('visitor.notFound')}</p>
      ) : stay ? (
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {format.dateTimeRange(
                new Date(stay.startTime),
                new Date(stay.endTime),
                buildDateTimeFormatOptions(
                  { dateStyle: 'medium', timeStyle: 'short' },
                  getLocationTimezone(stay.location) ?? siteZone,
                ),
              )}
            </span>
            <Badge variant={STATUS_BADGE_VARIANTS[status] ?? 'outline'}>
              {Object.hasOwn(STATUS_KEYS, status)
                ? t(STATUS_KEYS[status as keyof typeof STATUS_KEYS])
                : status}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {stay.location?.name || t('list.locationTbd')}
            {' · '}
            {tCommon('guests', { count: stay.guestCount })}
            {money ? ` · ${money}` : ''}
          </p>
          {status === 'confirmed' &&
          payment?.status === 'due' &&
          payment.settlement === 'on-arrival' ? (
            <HowToPay
              currency={payment.currency ?? currency}
              declared={payment.declaredMethod}
              instructions={instructions}
              locale={locale}
              owing={owing}
            />
          ) : null}
          {timing ? (
            <p className="text-xs text-muted-foreground">
              {tMoney(`timing.${timing}`)}
            </p>
          ) : null}
          {CANCELLABLE_STATUSES.has(status) ? (
            <div>
              <CancelConfirm
                busy={cancel.isPending}
                onConfirm={() => cancel.mutate()}
                question={t('list.confirmCancel')}
              />
            </div>
          ) : null}
          <FormStatus
            error={getFormErrorMessage(cancel.error, tCommon('unreachable'))}
          />
        </div>
      ) : null}
    </SettingsCard>
  )
}

'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  formError,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  startCheckout,
  type BookingCollection,
} from '@pravahaone/payload-reservation/api'
import { Button } from '@pravahaone/ui/components/ui/button'

import type { MoneyAction } from './price-chooser'

/**
 * Opens the Stripe page for a booking's money: to pay what is due, to
 * save the card it will be charged from, or to replace a declined one:
 * `startCheckout` on the headless tier, then the browser goes to the page
 * Stripe returns.
 */
export function PayNowButton({
  collection,
  id,
  action = 'payNow',
  linkKey,
  locale,
  onError,
}: {
  collection: BookingCollection
  id: number | string
  /** What the button asks for; its words are `reservation.money.actions`. */
  action?: MoneyAction
  /**
   * The ticket's link key, which pays a visitor's registration with no
   * account.
   */
  linkKey?: string
  locale: string
  onError: (message: string) => void
}) {
  const t = useTranslations('reservation.money')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tCommon = useTranslations('reservation.common')
  const pay = useMutation({
    mutationFn: async () => {
      const outcome = await startCheckout({
        collection,
        id,
        key: linkKey,
        locale,
      })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('checkoutFailed')))
      }
      return outcome.result.url
    },
    onError: (error) => onError(formError(error, tCommon('unreachable')) ?? ''),
    onSuccess: (url) => window.location.assign(url),
  })
  return (
    <Button
      disabled={pay.isPending}
      onClick={() => pay.mutate()}
      size="sm"
      type="button"
    >
      {pay.isPending ? t('opening') : t(`actions.${action}`)}
    </Button>
  )
}

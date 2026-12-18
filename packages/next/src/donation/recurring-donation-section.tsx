'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale } from '@pravahaone/next/content'
import { openPortal } from '@pravahaone/payload-donation/api'
import { useRecurringDonations } from '@pravahaone/payload-donation/client/react'
import { isRecurringDonationRunning } from '@pravahaone/payload-donation/lib'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The "Manage or cancel my recurring donation" section: the current plan,
 * and a link to the processor's own billing portal for any change to it.
 * Renders nothing when the donor has no recurring donation.
 */
export const RecurringDonationSection = ({ locale }: { locale: string }) => {
  const t = useTranslations('donation.recurring')
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const { user } = useCurrentUser()
  const { data: docs } = useRecurringDonations(user?.id)
  // A plan Stripe may still charge (one whose card failed too), else the
  // most recent one (a canceled one, say) so a donor can see what happened to
  // it. A failed read renders nothing, as no plan does: most accounts have
  // none, and a failed read here is not worth a banner on the rest of the
  // account page.
  const recurring = docs?.find(isRecurringDonationRunning) ?? docs?.[0]
  // The browser is on its way to the portal: the button says so.
  const [leaving, setLeaving] = useState(false)
  const manage = useMutation({
    mutationFn: async () => {
      const result = await openPortal({ id: recurring?.id, locale })
      if (!result.ok || !result.url) {
        throw new FormRefusal(refusal(result.refused ?? {}, t('portalFailed')))
      }
      return result.url
    },
    onSuccess: (url) => {
      window.location.assign(url)
      setLeaving(true)
    },
  })

  if (!recurring) return null

  const opening = manage.isPending || leaving

  return (
    <SettingsCard description={t('description')} title={t('title')}>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm">
          {t.rich('per', {
            amount: formatAmount(
              recurring.amount,
              recurring.currency,
              formatAs,
            ),
            b: (chunks) => <span className="font-medium">{chunks}</span>,
            interval: recurring.interval,
          })}
          {' · '}
          {t.has(`status.${recurring.status}`)
            ? t(`status.${recurring.status}`)
            : recurring.status}
        </p>

        {recurring.processor === 'stripe' ? (
          <Button disabled={opening} onClick={() => manage.mutate()}>
            {opening ? t('opening') : t('manage')}
          </Button>
        ) : null}
      </div>

      <FormStatus
        error={getFormErrorMessage(manage.error, t('portalFailed'))}
      />
    </SettingsCard>
  )
}

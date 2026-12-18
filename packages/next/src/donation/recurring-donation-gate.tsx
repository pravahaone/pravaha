'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useRecurringDonations } from '@pravahaone/payload-donation/client/react'
import { isRecurringDonationRunning } from '@pravahaone/payload-donation/lib'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * A wrapper for the page that closes the account. While the member has a
 * recurring donation still running, which makes the server refuse the
 * closing, it shows the reason and a link to the page that cancels it in
 * place of the page, so no confirmation link is mailed that would be
 * refused. A failed or unanswered read leaves the page as it is.
 */
export const RecurringDonationGate = ({
  accountPath,
  children,
  locale,
}: {
  /**
   * The path of the account page that lists the member's donations (the
   * plugin's `accountPath`).
   */
  accountPath: string
  children: ReactNode
  locale: string
}) => {
  const t = useTranslations('donation')
  const { user } = useCurrentUser()
  const { data: recurring } = useRecurringDonations(user?.id)
  const running = recurring?.some(isRecurringDonationRunning)

  if (!running) return children

  return (
    <SettingsCard
      description={t('refusals.closeWithRecurring')}
      title={t('recurring.title')}
    >
      <div>
        <Link
          className={buttonVariants({ variant: 'outline' })}
          href={`/${locale}${accountPath}`}
        >
          {t('donate.manage')}
        </Link>
      </div>
    </SettingsCard>
  )
}

import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import { SecurityCard } from './security-card'

/**
 * The Security tab's "danger zone": a small card that links to
 * `/account/delete-account`, the page that runs the flow. A page rather
 * than a dialog, since the flow has several steps (what goes, the
 * password, a second-factor code, then "check your email").
 */
export const DeleteAccountSection = ({ locale }: { locale: string }) => {
  const t = useTranslations('profile.closing.section')

  return (
    <SecurityCard
      action={
        <Link
          className={buttonVariants({ size: 'sm', variant: 'destructive' })}
          href={`/${locale}/account/delete-account`}
        >
          {t('action')}
        </Link>
      }
      id="account-delete"
      title={t('title')}
    >
      <p className="text-sm text-muted-foreground">{t('description')}</p>
    </SecurityCard>
  )
}

import { useTranslations } from 'next-intl'

import { dataExportUrl } from '@pravahaone/payload-profile/api'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import { SecurityCard } from './security-card'

/** The download of what the site holds about the member, as one file. */
export const DataExportLink = () => {
  const t = useTranslations('profile.dataExport')

  return (
    <a
      className={buttonVariants({ size: 'sm', variant: 'outline' })}
      download
      href={dataExportUrl()}
    >
      {t('action')}
    </a>
  )
}

/** A card that downloads what the site holds about the member, as one file. */
export const DataExportSection = () => {
  const t = useTranslations('profile.dataExport')

  return (
    <SecurityCard
      action={<DataExportLink />}
      id="account-data-export"
      title={t('title')}
    >
      <p className="text-sm text-muted-foreground">{t('description')}</p>
    </SecurityCard>
  )
}

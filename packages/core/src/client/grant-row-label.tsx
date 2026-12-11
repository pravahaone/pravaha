'use client'

import { useConfig, useRowLabel, useTranslation } from '@payloadcms/ui'
import { formatDate } from '@payloadcms/ui/shared'

import type { CoreTranslationKeys, CoreTranslations } from '../translations'

/** A grant's row, collapsed: the role, and when it ends. */
export function GrantRowLabel() {
  const { i18n, t } = useTranslation<CoreTranslations, CoreTranslationKeys>()
  const { config } = useConfig()
  const { data, rowNumber } = useRowLabel<{
    role?: null | string
    until?: null | string
  }>()
  const number = String((rowNumber ?? 0) + 1).padStart(2, '0')
  if (!data?.role) return <>{t('core:grants.grant', { number })}</>
  return (
    <>
      {data.role}
      {data.until
        ? t('core:grants.until', {
            // As Payload's own date cells show a date.
            day: formatDate({
              date: data.until,
              i18n,
              pattern: config.admin.dateFormat,
            }),
          })
        : ''}
    </>
  )
}

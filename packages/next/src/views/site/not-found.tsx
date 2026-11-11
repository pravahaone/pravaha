'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * The site's 404 under `[locale]`. A client component: a not-found page is
 * given no params, and the layout's provider already holds the visitor's
 * messages.
 */
export function NotFoundPage() {
  const t = useTranslations('content.pages')
  // Home in the language being read; `/` would pick one from the browser.
  const locale = useLocale()

  return (
    <PageHeader lede={t('notFound')} title="404">
      {/* A child of the header: on a 404 the action is the content. */}
      <div>
        <Link
          className={buttonVariants({ variant: 'default' })}
          href={`/${locale}`}
        >
          {t('goHome')}
        </Link>
      </div>
    </PageHeader>
  )
}

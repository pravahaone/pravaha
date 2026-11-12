'use client'

import type { ErrorInfo } from 'next/error'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * The site's error boundary under `[locale]`: a page that throws keeps the
 * site's header and footer and offers a retry in the reader's language. What
 * failed goes to the server's log, never to the page. It is a section, not a
 * view, since Next takes an error boundary only from a client file, which a
 * view's entry would bring its server code into. Next passes it `retry`
 * (refresh, then reset) beside `reset` (`ErrorInfo`).
 */
export function ErrorPage({ retry }: ErrorInfo) {
  const t = useTranslations('content.pages')
  const locale = useLocale()

  return (
    <PageHeader title={t('failed')}>
      <div className="flex flex-wrap gap-2">
        <Button onClick={retry}>{t('retry')}</Button>
        <Link
          className={buttonVariants({ variant: 'outline' })}
          href={`/${locale}`}
        >
          {t('goHome')}
        </Link>
      </div>
    </PageHeader>
  )
}

'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { useHydrated } from '@pravahaone/core/react'
import { unsubscribe } from '@pravahaone/payload-subscription/api'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The page an issue's unsubscribe link opens: one button, and no
 * confirmation step after it.
 *
 * Loading the page changes nothing. Mail security gateways open every link
 * in every message they deliver, in a browser that runs scripts, so a page
 * that acted on load would unsubscribe readers who never clicked. The
 * button posts to the same endpoint as a mailbox provider's one-click
 * unsubscribe (RFC 8058), which needs no page.
 */
export const UnsubscribeClient = ({
  locale,
  token,
  tag,
}: {
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
  /** The link's `?tag=`, read by the page on the server. */
  tag: null | string
}) => {
  const t = useTranslations('subscription')
  const hydrated = useHydrated()

  // The endpoint answers 200 for every token, known or not, so a reader
  // learns nothing about who is subscribed; only a failed request, or a
  // link with no token, leaves the reader subscribed, and the page says so.
  const leave = useMutation({ mutationFn: unsubscribe })

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('unsubscribe.linkIncomplete')}</p>
        <Link className="underline" href={`/${locale}`}>
          {t('common.backToSite')}
        </Link>
      </div>
    )
  }

  if (!leave.isSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <Button
            disabled={!hydrated || leave.isPending}
            onClick={() => leave.mutate({ token, tag })}
            type="button"
          >
            {t('unsubscribe.title')}
          </Button>
        </div>
        <FormStatus
          error={leave.isError ? t('unsubscribe.failed') : null}
          notice={leave.isPending ? t('unsubscribe.working') : null}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{tag ? t('unsubscribe.doneTag') : t('unsubscribe.done')}</p>
      <p className="text-sm opacity-70">{t('unsubscribe.note')}</p>
      <Link className="underline" href={`/${locale}`}>
        {t('common.backToSite')}
      </Link>
    </div>
  )
}

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useHydrated } from '@pravahaone/core/react'
import {
  useAddEmailPreview,
  useEmailLink,
} from '@pravahaone/payload-profile/client/react'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * The page that redeems the "add a secondary email" link
 * `requestAddEmailEndpoint` mails.
 *
 * It asks for an explicit click, as `RevertEmailClient` does; the POST never
 * fires on mount. Whoever opens the link may not own the account that
 * asked, and confirming gives that account a way to sign in with this
 * address and the earlier records made with it, so the page first says who
 * asked and what confirming does.
 */
export const AddEmailClient = ({
  locale,
  token,
}: {
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const hydrated = useHydrated()
  const t = useTranslations('profile.emails.confirm')

  const preview = useAddEmailPreview(token)
  const asked = preview.data?.ok ? preview.data.result : undefined
  const confirm = useEmailLink('add')

  // A link without a token has failed before anything is asked; one the
  // server does not know fails before a button is offered.
  const state = !token
    ? 'failed'
    : !confirm.isIdle
      ? confirm.isPending
        ? 'working'
        : confirm.data?.ok
          ? confirm.data.result?.alreadyAdded
            ? 'already'
            : 'done'
          : 'failed'
      : asked
        ? 'idle'
        : preview.isPending
          ? 'checking'
          : 'failed'

  if (state === 'checking' || state === 'working') {
    return <p className="text-sm opacity-70">{t(state)}</p>
  }

  if (state === 'idle' && asked) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('prompt', asked)}</p>
        <p>{t('effect')}</p>
        <p className="text-sm opacity-70">{t('otherwise')}</p>
        <Button
          type="button"
          className="w-fit"
          disabled={!hydrated}
          onClick={() => token && confirm.mutate(token)}
        >
          {t('action')}
        </Button>
      </div>
    )
  }

  if (state === 'failed') {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('invalid')}</p>
        <p className="text-sm opacity-70">{t('requestFresh')}</p>
        <Link className="underline" href={`/${locale}/account`}>
          {t('toAccount')}
        </Link>
      </div>
    )
  }

  if (state === 'already') {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('already')}</p>
        <Link className="underline" href={`/${locale}/account`}>
          {t('toAccount')}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{t('done')}</p>
      <p className="text-sm opacity-70">{t('doneNote')}</p>
      <Link className="underline" href={`/${locale}/account`}>
        {t('toAccount')}
      </Link>
    </div>
  )
}

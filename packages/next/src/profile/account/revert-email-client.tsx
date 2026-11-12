'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useHydrated } from '@pravahaone/core/react'
import { useEmailLink } from '@pravahaone/payload-profile/client/react'
import { signInPath } from '@pravahaone/payload-profile/lib'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * Redeems the revert link sent to the old address: undoes an email-address
 * change the account holder did not make.
 *
 * Requires an explicit click; the POST never fires on mount. Reverting
 * reasserts control over sign-in credentials for an account someone else
 * may currently be using, so a forwarded email or a mail client
 * pre-rendering the page in a preview pane must not trigger a real account
 * change.
 */
export const RevertEmailClient = ({
  locale,
  token,
}: {
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const hydrated = useHydrated()
  const t = useTranslations('profile.revertEmail')
  const tAuth = useTranslations('profile.auth')

  const revert = useEmailLink('revert')
  const state = !token
    ? 'failed'
    : revert.isIdle
      ? 'idle'
      : revert.isPending
        ? 'working'
        : revert.data?.ok
          ? revert.data.result?.alreadyReverted
            ? 'already'
            : 'done'
          : 'failed'

  if (state === 'idle') {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('prompt')}</p>
        <Button
          type="button"
          className="w-fit"
          disabled={!hydrated}
          onClick={() => token && revert.mutate(token)}
        >
          {t('action')}
        </Button>
      </div>
    )
  }

  if (state === 'working') {
    return <p className="text-sm opacity-70">{t('working')}</p>
  }

  if (state === 'failed') {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('invalid')}</p>
        <Link className="underline" href={`/${locale}`}>
          {t('backToSite')}
        </Link>
      </div>
    )
  }

  if (state === 'already') {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('already')}</p>
        <Link className="underline" href={`/${locale}`}>
          {t('backToSite')}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{t('done')}</p>
      <p className="text-sm opacity-70">{t('doneDetail')}</p>
      <Link className="underline" href={signInPath(locale)}>
        {tAuth('submit.signin')}
      </Link>
    </div>
  )
}

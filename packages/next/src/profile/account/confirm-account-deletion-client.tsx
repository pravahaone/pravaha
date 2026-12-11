'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { refusalOf } from '@pravahaone/core/lib'
import { useHydrated, useRefusalMessage } from '@pravahaone/core/react'
import { confirmAccountDeletion } from '@pravahaone/payload-profile/api'
import { signOut } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * Redeems the confirmation link `requestAccountDeletionEndpoint` mails, the
 * second gate of account closure. Same shape as `RevertEmailClient`
 * (token-in-query, explicit click, idle/working/done/failed/already
 * states), since both are "redeem a mailed, no-session bearer token"
 * landing pages. An explicit click, not an auto-fire on load, is the bar
 * this kind of page clears: a forwarded email, or a mail client's preview
 * pane rendering this page, must not be able to trigger the action on its
 * own.
 */
export const ConfirmAccountDeletionClient = ({
  eraseAfterWindow,
  locale,
  token,
}: {
  /**
   * Whether a closed account is erased when its recovery window ends (profile's
   * `recovery.eraseAfterWindow`).
   */
  eraseAfterWindow: boolean
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const t = useTranslations('profile.closing')
  const refusal = useRefusalMessage()
  const hydrated = useHydrated()

  const confirm = useMutation({
    mutationFn: async () => {
      const closed = await confirmAccountDeletion(token!)
      // Best-effort: the server already stopped this session from resolving
      // to a live user the moment the account was trashed, so this only tidies
      // up whatever the browser still holds locally.
      if (closed.ok) await signOut().catch(() => {})
      return closed
    },
  })

  if (!token || confirm.isError || (confirm.data && !confirm.data.ok)) {
    // A link that no longer works is said in full here; any other refusal,
    // a module's own of the closing among them, is worded by its message.
    const refused = confirm.data?.ok === false ? confirm.data.refused : null
    return (
      <div className="flex flex-col gap-4">
        <p>
          {refusalOf(refused)?.key === 'profile.refusals.linkInvalid'
            ? t('confirm.invalid')
            : refusal(refused, t('confirm.invalid'))}
        </p>
        <Link className="underline" href={`/${locale}`}>
          {t('backToSite')}
        </Link>
      </div>
    )
  }

  if (confirm.isIdle) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('confirm.prompt')}</p>
        <Button
          type="button"
          variant="destructive"
          className="w-fit"
          disabled={!hydrated}
          onClick={() => confirm.mutate()}
        >
          {t('confirm.action')}
        </Button>
      </div>
    )
  }

  if (confirm.isPending) {
    return <p className="text-sm opacity-70">{t('confirm.working')}</p>
  }

  if (confirm.data?.ok && confirm.data.result?.alreadyClosed) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('confirm.already')}</p>
        <Link className="underline" href={`/${locale}`}>
          {t('backToSite')}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{t('confirm.done')}</p>
      <p className="text-sm opacity-70">
        {t(eraseAfterWindow ? 'confirm.doneDetail' : 'confirm.doneDetailKept')}
      </p>
      <Link className="underline" href={`/${locale}`}>
        {t('backToSite')}
      </Link>
    </div>
  )
}

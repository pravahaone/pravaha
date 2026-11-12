'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { useHydrated } from '@pravahaone/core/react'
import { confirmMerge } from '@pravahaone/payload-profile/api'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * Redeems one side of the dual-confirmation link the merge request mails
 * to both accounts (the `user-merge-requests` collection holds the full
 * design). Same shape as `ConfirmAccountDeletionClient` (requestId and
 * token in the query, explicit click, idle/working/done/failed states),
 * since both are "redeem a mailed, no-session bearer token" landing pages:
 * an explicit click, not an auto-fire on load, so a forwarded email or a
 * mail client's preview pane cannot trigger the confirmation on its own.
 *
 * No sign-out, unlike the deletion flow. Confirming a merge does not itself
 * change anything about either account; the endpoint only records a
 * confirmed-at timestamp. The actual merge, and whatever happens to the
 * loser's session, is a separate staff step that has not run even once
 * both sides have confirmed.
 *
 * Works signed out. The loser-side recipient in particular may not be
 * signed in, or may be on a different device than the one they usually
 * use for that account. This page and the endpoint it calls never check
 * `req.user`; holding the token is the authorization.
 */
export const ConfirmMergeClient = ({
  locale,
  requestId,
  token,
}: {
  locale: string
  /** The link's `?requestId=`, read by the page on the server. */
  requestId: null | string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const hydrated = useHydrated()
  const t = useTranslations('profile.merge')

  const confirm = useMutation({
    mutationFn: () => confirmMerge(requestId!, token!),
  })

  if (
    !requestId ||
    !token ||
    confirm.isError ||
    (confirm.data && !confirm.data.ok)
  ) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('invalid')}</p>
        <Link className="underline" href={`/${locale}`}>
          {t('backToSite')}
        </Link>
      </div>
    )
  }

  if (confirm.isIdle) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('prompt')}</p>
        <Button
          type="button"
          className="w-fit"
          disabled={!hydrated}
          onClick={() => confirm.mutate()}
        >
          {t('action')}
        </Button>
      </div>
    )
  }

  if (confirm.isPending) {
    return <p className="text-sm opacity-70">{t('working')}</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{t('confirmed')}</p>
      <p className="text-sm opacity-70">
        {confirm.data?.ok && confirm.data.result?.bothConfirmed
          ? t('bothConfirmed')
          : t('waiting')}
      </p>
      <Link className="underline" href={`/${locale}`}>
        {t('backToSite')}
      </Link>
    </div>
  )
}

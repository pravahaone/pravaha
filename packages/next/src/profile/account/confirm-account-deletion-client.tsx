'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { getRefusal } from '@pravahaone/core/lib'
import { useRefusalMessage } from '@pravahaone/core/react'
import { confirmAccountDeletion } from '@pravahaone/payload-profile/api'
import { signOut } from '@pravahaone/payload-profile/auth/client'

import { RedeemLinkPanel } from './redeem-link-panel'

/**
 * The page the confirmation link `requestAccountDeletionEndpoint` mails
 * opens, the second gate of account closure: a prompt and one button
 * (`RedeemLinkPanel`) that closes the account, then signs this browser out.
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

  const back = (
    <Link className="underline" href={`/${locale}`}>
      {t('backToSite')}
    </Link>
  )
  // A link that no longer works is said in full here; any other refusal,
  // a module's own of the closing among them, is worded by its message.
  const refused = confirm.data?.ok === false ? confirm.data.refused : null

  return (
    <RedeemLinkPanel
      action={t('confirm.action')}
      destructive
      done={
        confirm.data?.ok && confirm.data.result?.alreadyClosed ? (
          <>
            <p>{t('confirm.already')}</p>
            {back}
          </>
        ) : (
          <>
            <p>{t('confirm.done')}</p>
            <p className="text-sm opacity-70">
              {t(
                eraseAfterWindow
                  ? 'confirm.doneDetail'
                  : 'confirm.doneDetailKept',
              )}
            </p>
            {back}
          </>
        )
      }
      failed={
        <>
          <p>
            {getRefusal(refused)?.key === 'profile.refusals.linkInvalid'
              ? t('confirm.invalid')
              : refusal(refused, t('confirm.invalid'))}
          </p>
          {back}
        </>
      }
      link={confirm}
      onAct={() => confirm.mutate()}
      prompt={<p>{t('confirm.prompt')}</p>}
      ready={Boolean(token)}
      working={t('confirm.working')}
    />
  )
}

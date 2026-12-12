'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { confirmMerge } from '@pravahaone/payload-profile/api'

import { RedeemLink } from './redeem-link'

/**
 * The page one side of the dual-confirmation link the merge request mails
 * to both accounts opens (the `user-merge-requests` collection holds the
 * full design): a prompt and one button (`RedeemLink`) that confirms this
 * side.
 *
 * No sign-out, unlike the deletion flow. For a merge staff started,
 * confirming only records a confirmed-at timestamp, and the merge is a
 * separate staff step. A merge the member started runs on the second
 * confirmation, the account the member asked from staying; the page says
 * which account stays before the click.
 *
 * Works signed out. The loser-side recipient in particular may not be
 * signed in, or may be on a different device than the one they usually
 * use for that account. This page and the endpoint it calls never check
 * `req.user`; holding the token is the authorization.
 */
export const ConfirmMergeClient = ({
  by,
  locale,
  requestId,
  side,
  token,
}: {
  /** The link's `?by=`: who started the merge, for the page's words only. */
  by?: null | string
  locale: string
  /** The link's `?side=`: whether this account stays, for the page's words only. */
  side?: null | string
  /** The link's `?requestId=`, read by the page on the server. */
  requestId: null | string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const t = useTranslations('profile.merge')

  const confirm = useMutation({
    mutationFn: () => confirmMerge(requestId!, token!),
  })

  const back = (
    <Link className="underline" href={`/${locale}`}>
      {t('backToSite')}
    </Link>
  )

  return (
    <RedeemLink
      action={t('action')}
      done={
        <>
          <p>
            {confirm.data?.ok && confirm.data.result?.merged
              ? t('merged')
              : confirm.data?.ok && confirm.data.result?.bothConfirmed
                ? t('bothConfirmed')
                : by === 'member'
                  ? t('waitingMember')
                  : t('waiting')}
          </p>
          {back}
        </>
      }
      failed={
        <>
          <p>{t('invalid')}</p>
          {back}
        </>
      }
      link={confirm}
      onAct={() => confirm.mutate()}
      prompt={
        <>
          <p>{by === 'member' ? t('promptMember') : t('prompt')}</p>
          {side === 'survivor' || side === 'loser' ? (
            <p>{t(side === 'survivor' ? 'stays' : 'goes')}</p>
          ) : null}
        </>
      }
      ready={Boolean(requestId && token)}
      working={t('working')}
    />
  )
}

'use client'

import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { confirmMerge } from '@pravahaone/payload-profile/api'

import { RedeemLinkPanel } from './redeem-link-panel'

/**
 * The page that one side of a merge request's confirmation link opens (the
 * request mails a link to both accounts): a prompt and one button
 * (`RedeemLinkPanel`) that confirms this side.
 *
 * It does not sign out. For a merge staff started, confirming only records
 * the confirmation, and staff merge separately; a merge the member started
 * runs on the second confirmation, and the account the member asked from
 * stays, which the page says before the click. It works signed out, since
 * the account that goes may not be signed in on this device: holding the
 * token is the proof.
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
  /**
   * The link's `?side=`: whether this account stays, for the page's words only.
   */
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
    <RedeemLinkPanel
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

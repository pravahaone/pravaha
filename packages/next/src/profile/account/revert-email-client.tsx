'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useEmailLink } from '@pravahaone/payload-profile/client/react'
import { signInPath } from '@pravahaone/payload-profile/lib'

import { RedeemLink } from './redeem-link'

/**
 * The page the revert link sent to the old address opens: a prompt and one
 * button (`RedeemLink`) that undoes an email-address change the account
 * holder did not make. Reverting takes back sign-in for an account someone
 * else may be using, so it must wait for the click.
 */
export const RevertEmailClient = ({
  locale,
  token,
}: {
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
}) => {
  const t = useTranslations('profile.revertEmail')
  const tAuth = useTranslations('profile.auth')

  const revert = useEmailLink('revert')

  const back = (
    <Link className="underline" href={`/${locale}`}>
      {t('backToSite')}
    </Link>
  )

  return (
    <RedeemLink
      action={t('action')}
      done={
        revert.data?.ok && revert.data.result?.alreadyReverted ? (
          <>
            <p>{t('already')}</p>
            {back}
          </>
        ) : (
          <>
            <p>{t('done')}</p>
            <p className="text-sm opacity-70">{t('doneDetail')}</p>
            <Link className="underline" href={signInPath(locale)}>
              {tAuth('submit.signin')}
            </Link>
          </>
        )
      }
      failed={
        <>
          <p>{t('invalid')}</p>
          {back}
        </>
      }
      link={revert}
      onAct={() => token && revert.mutate(token)}
      prompt={<p>{t('prompt')}</p>}
      ready={Boolean(token)}
      working={t('working')}
    />
  )
}

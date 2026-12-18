'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useHydrated,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  answerInvitation,
  fetchInvitationPreview,
  requestAddEmail,
} from '@pravahaone/payload-profile/api'
import { signOut } from '@pravahaone/payload-profile/auth/client'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  PROFILE_FIELD_REFUSALS,
  buildSignInPath,
  buildSignUpPath,
} from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * The page an invitation's link opens. The link is not tied to the address
 * it was mailed to: a visitor signs in or creates an account first and
 * comes back here. A reader whose account is newer than the invitation is
 * asked once whether they already have another account. They accept or
 * decline with a click, never on load, so a mail client's preview cannot
 * answer for them; after accepting, adding the invited address is offered.
 */
export const RelationshipInvitationClient = ({
  locale,
  token,
  ways,
}: {
  locale: string
  /** The link's `?token=`, read by the page on the server. */
  token: null | string
  /** The site's `signIn` options: where a visitor creates an account. */
  ways?: { emailLink?: boolean; password?: boolean }
}) => {
  const hydrated = useHydrated()
  const t = useTranslations('profile.invitation')
  const tRelated = useTranslations('profile.related')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const { isLoading, user } = useCurrentUser()
  const [goOn, setGoOn] = useState(false)
  const here = `/${locale}/auth/invitation?${new URLSearchParams({ token: token ?? '' })}`

  // Read again once the member resolves: whether it is their own, or new.
  const preview = useQuery({
    enabled: Boolean(token) && !isLoading,
    queryFn: () => fetchInvitationPreview(token!),
    queryKey: ['/users/preview-relationship-invitation', token, user?.id],
  })
  const answer = useMutation({
    mutationFn: async (accept: boolean) => {
      const outcome = await answerInvitation(token!, accept)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
      return { accept, addEmail: outcome.result.addEmail }
    },
  })
  const addEmail = useMutation({
    mutationFn: async (address: string) => {
      const outcome = await requestAddEmail(address)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('addFailed')))
      }
    },
  })

  const toSite = (
    <Link className="underline" href={`/${locale}`}>
      {t('backToSite')}
    </Link>
  )

  if (token && (isLoading || preview.isPending)) {
    return <p className="text-sm opacity-70">{t('checking')}</p>
  }
  const invitation = preview.data?.ok ? preview.data.result : undefined
  if (!token || !invitation) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('invalid')}</p>
        {toSite}
      </div>
    )
  }

  const offer = t('offer', {
    inviter: invitation.inviter,
    type: invitation.type,
  })
  const canRegister = <p>{tRelated('canRegister')}</p>

  if (answer.data) {
    return (
      <div className="flex flex-col gap-4">
        <p>
          {answer.data.accept
            ? t('accepted', {
                inviter: invitation.inviter,
                type: invitation.type,
              })
            : t('declined')}
        </p>
        {answer.data.addEmail ? (
          <div className="flex flex-col gap-2">
            <p>{t('addPrompt', { email: answer.data.addEmail })}</p>
            <FormStatus
              error={getFormErrorMessage(addEmail.error, t('addFailed'))}
              notice={
                addEmail.isSuccess
                  ? t('addSent', { email: answer.data.addEmail })
                  : null
              }
            />
            {addEmail.isSuccess ? null : (
              <Button
                className="w-fit"
                disabled={addEmail.isPending}
                onClick={() => {
                  const address = answer.data?.addEmail
                  if (address) addEmail.mutate(address)
                }}
                type="button"
                variant="outline"
              >
                {t('addAction')}
              </Button>
            )}
          </div>
        ) : null}
        <Link className="underline" href={`/${locale}/account#related-people`}>
          {t('toAccount')}
        </Link>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex flex-col gap-4">
        <p>{offer}</p>
        {canRegister}
        <p className="text-sm opacity-70">{t('signInFirst')}</p>
        <div className="flex flex-wrap gap-2">
          <Link
            className={buttonVariants()}
            href={buildSignInPath(locale, here)}
          >
            {t('signIn')}
          </Link>
          <Link
            className={buttonVariants({ variant: 'outline' })}
            href={buildSignUpPath(locale, here, ways)}
          >
            {t('signUp')}
          </Link>
        </div>
        <Link
          className="text-sm underline"
          href={`/${locale}/auth/which-address`}
        >
          {t('whichAddress')}
        </Link>
      </div>
    )
  }

  if (invitation.own) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('own')}</p>
        {toSite}
      </div>
    )
  }

  if (invitation.newAccount && !goOn) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('newAccount', { email: user.email })}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setGoOn(true)} type="button">
            {t('continue')}
          </Button>
          <Button
            onClick={async () => {
              await signOut().catch(() => {})
              window.location.assign(buildSignInPath(locale, here))
            }}
            type="button"
            variant="outline"
          >
            {t('useOther')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{offer}</p>
      {canRegister}
      <FormStatus error={getFormErrorMessage(answer.error, t('failed'))} />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={!hydrated || answer.isPending}
          onClick={() => answer.mutate(true)}
          type="button"
        >
          {t('accept')}
        </Button>
        <Button
          disabled={!hydrated || answer.isPending}
          onClick={() => answer.mutate(false)}
          type="button"
          variant="outline"
        >
          {t('decline')}
        </Button>
      </div>
    </div>
  )
}

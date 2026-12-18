'use client'

import { useEffect, useState } from 'react'
import { getAuthLinkURL } from '@better-auth-ui/core'
import { useAuth } from '@better-auth-ui/react'
import { useTranslations } from 'next-intl'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Spinner } from '@pravahaone/ui/components/ui/spinner'

import { PasskeyButton } from '../better-auth-ui/components/auth/passkey/passkey-button'
import { TwoFactorChallenge } from '../better-auth-ui/components/auth/two-factor/two-factor-challenge'
import type { AuthViewProps } from '../better-auth-ui/lib/auth/auth-plugin'
import { storeTwoFactorMethods } from '../better-auth-ui/lib/auth/two-factor-methods'
import { useProfileAuthOptions, type SecondSteps } from './profile-auth-options'
import { TwoFactorResetRequest } from './two-factor-reset-request'

/**
 * Asks the server, once `asked`, what the sign-in pending in this browser
 * may finish with: `undefined` until it answers, `null` where it cannot be
 * reached. The answer's codes are written where the library's challenge
 * reads them, before anything draws it, so it shows exactly those.
 */
export const useSecondSteps = (
  asked: boolean,
): null | SecondSteps | undefined => {
  const [steps, setSteps] = useState<null | SecondSteps>()

  useEffect(() => {
    if (!asked) return
    let current = true
    const settle = (answer: null | SecondSteps) => {
      if (!current) return
      if (answer) storeTwoFactorMethods(answer.methods)
      setSteps(answer)
    }
    authClient
      .$fetch<SecondSteps>('/two-factor/methods', { method: 'GET' })
      .then(({ data, error }) => settle(error ? null : data))
      .catch(() => settle(null))
    return () => {
      current = false
    }
  }, [asked])

  return steps
}

/**
 * The second-step page, drawn from the server's list for the pending
 * sign-in: the passkey button where the account has a passkey, then the
 * library's challenge where it has a code to give, and the way out for a
 * member who can use none of them. A browser with no sign-in pending is
 * sent to the sign-in screen. Where the server cannot be asked, the
 * library's challenge is drawn as it comes.
 */
export const SecondStepView = ({ className }: AuthViewProps) => {
  const t = useTranslations('profile.auth')
  const { basePaths, navigate, redirectTo, viewPaths } = useAuth()
  const { secondSteps } = useProfileAuthOptions()
  const nonePending = secondSteps?.methods.length === 0
  const signIn = getAuthLinkURL(
    `${basePaths.auth}/${viewPaths.auth.signIn}`,
    redirectTo,
  )

  useEffect(() => {
    if (nonePending) navigate({ replace: true, to: signIn })
  }, [navigate, nonePending, signIn])

  if (nonePending) return null
  // Decorative: the page's parts follow at once, and they are what is read.
  if (secondSteps === undefined) {
    return <Spinner aria-hidden aria-label={undefined} role="presentation" />
  }

  const passkey = secondSteps?.methods.includes('passkey') ?? false
  const codes =
    !secondSteps ||
    secondSteps.methods.some((method) => method === 'totp' || method === 'otp')

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {passkey ? (
        <div className="flex w-full max-w-sm flex-col gap-2">
          <p className="text-sm">{t('passkeyStep')}</p>
          <PasskeyButton />
        </div>
      ) : null}
      {codes ? <TwoFactorChallenge className={className} /> : null}
      <TwoFactorResetRequest />
    </div>
  )
}

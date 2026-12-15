'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import type { AdditionalFields } from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import { Auth } from '../better-auth-ui/components/auth/auth'
import { AuthUIProvider } from './auth-ui-provider'
import { LinkSignUp } from './link-sign-up'
import { PasskeyStep } from './passkey-step'
import { useLegalLinks, useTermsStatement } from './terms-checkbox'
import { TwoFactorResetRequest } from './two-factor-reset-request'
import { useNameFields } from './use-name-fields'

type SocialProvider = 'apple' | 'google'

/**
 * One of the sign-in screens (`path` is the segment under
 * `/<locale>/login/`), inside the library's provider, with what the page
 * knows from the server.
 *
 * - The sign-up form carries the given and family name, `givenName`
 *   required when the site's policy says so, and the terms box: a
 *   required tick stating the site's minimum age, sent with the form and
 *   dropped by the server, which records the acceptance and that age
 *   itself on every account-creation path.
 * - Below it, a sign-up by emailed link with no password, which reads the
 *   form's one terms tick and sends the captcha token.
 * - A social provider whose sign-up the server has turned off is left off
 *   the sign-up screen; it stays on sign-in.
 * - The sign-in screens say what continuing accepts and states, since a
 *   first social sign-in creates an account.
 */
export const AuthUIView = ({
  locale,
  minimumAge,
  path,
  privacyHref,
  redirectTo,
  requireFirstName,
  socialProviders,
  socialSignUpDisabled,
  termsHref,
}: {
  locale: string
  /**
   * The youngest age the site accepts a member at, which the terms statement
   * names.
   */
  minimumAge: number
  path: string
  /** The published privacy policy; none until one is published. */
  privacyHref: null | string
  redirectTo: string
  requireFirstName: boolean
  socialProviders: SocialProvider[]
  socialSignUpDisabled: Partial<Record<SocialProvider, boolean>>
  /** The published terms of use; none until they are published. */
  termsHref: null | string
}) => {
  const t = useTranslations('profile.auth')
  const isSignUp = path === 'sign-up'
  const legal = useLegalLinks({ minimumAge, privacyHref, termsHref })
  const statement = useTermsStatement({ minimumAge, privacyHref, termsHref })

  const nameFields = useNameFields(requireFirstName)
  const additionalFields = useMemo<AdditionalFields>(
    () => [
      ...nameFields,
      {
        inputType: 'checkbox',
        label: statement,
        name: 'acceptedTerms',
        profile: false,
        required: true,
        signUp: true,
        type: 'boolean',
      },
    ],
    [nameFields, statement],
  )

  const providers = isSignUp
    ? socialProviders.filter((provider) => !socialSignUpDisabled[provider])
    : socialProviders

  return (
    <AuthUIProvider
      additionalFields={additionalFields}
      locale={locale}
      redirectTo={redirectTo}
      signIn={path === 'sign-in'}
      signUp={isSignUp}
      socialProviders={providers}
    >
      <div className="flex w-full flex-col items-center gap-4">
        {path === 'two-factor' ? <PasskeyStep /> : null}
        <Auth className="w-full" path={path} />
        {path === 'two-factor' ? <TwoFactorResetRequest /> : null}
        {isSignUp ? <LinkSignUp landing={`/${locale}${redirectTo}`} /> : null}
        {path === 'sign-in' || path === 'magic-link' || path === 'email-otp' ? (
          <p className="max-w-sm text-xs opacity-70">
            {t.rich('consent.signin', legal)}
          </p>
        ) : null}
        {path === 'sign-in' ? (
          <Link
            className="text-sm underline"
            href={`/${locale}/account/which-address`}
          >
            {t('whichAddress')}
          </Link>
        ) : null}
      </div>
    </AuthUIProvider>
  )
}

'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import {
  getProviderId,
  type AdditionalFields,
  type AuthSocialProvider,
} from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import { LINK_SIGN_UP_PATH } from '@pravahaone/payload-profile/lib'

import { Auth } from '../better-auth-ui/components/auth/auth'
import { AuthUIProvider, type AuthScreen } from './auth-ui-provider'
import { EVERY_WAY_IN, type SignInWays } from './profile-auth-options'
import { useSecondSteps } from './second-step-view'
import { useLegalLinks, useTermsStatement } from './terms-checkbox'
import { UnfinishedJoiningRedirect } from './unfinished-joining-redirect'
import { useNameFields } from './use-name-fields'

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
 * - The sign-up by emailed link and the second-step page are views of the
 *   project's own plugin, which the library draws as it draws its own. The
 *   second-step page is given what the server says the pending sign-in may
 *   finish with, asked here once.
 * - A social provider whose sign-up the server has turned off is left off
 *   the sign-up screen; it stays on sign-in.
 * - The sign-in screens say what continuing accepts and states, since a
 *   first social sign-in creates an account.
 * - A browser that holds an unfinished account's session is sent to the
 *   finish step (`UnfinishedJoiningRedirect`).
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
  ways = EVERY_WAY_IN,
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
  socialProviders: AuthSocialProvider[]
  socialSignUpDisabled: Partial<Record<string, boolean>>
  /** The published terms of use; none until they are published. */
  termsHref: null | string
  /** The site's `signIn` options, as the server resolved them. */
  ways?: SignInWays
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
    ? socialProviders.filter(
        (provider) => !socialSignUpDisabled[getProviderId(provider)],
      )
    : socialProviders

  const secondSteps = useSecondSteps(path === 'two-factor')
  const botCheck = isSignUp || path === LINK_SIGN_UP_PATH
  const screen = useMemo<AuthScreen>(
    () => ({
      botCheck,
      links: { minimumAge, privacyHref, termsHref },
      secondSteps,
      signUp: isSignUp,
      ways,
    }),
    [botCheck, isSignUp, minimumAge, privacyHref, secondSteps, termsHref, ways],
  )

  return (
    <AuthUIProvider
      additionalFields={additionalFields}
      locale={locale}
      redirectTo={redirectTo}
      screen={screen}
      signIn={path === 'sign-in'}
      socialProviders={providers}
    >
      <UnfinishedJoiningRedirect locale={locale} />
      <div className="flex w-full flex-col items-center gap-4">
        <Auth className="w-full" path={path} />
        {path === 'sign-in' || path === 'magic-link' || path === 'email-otp' ? (
          <p className="max-w-sm text-xs opacity-70">
            {t.rich('consent.signin', legal)}
          </p>
        ) : null}
        {path === 'sign-in' ? (
          <Link
            className="text-sm underline"
            href={`/${locale}/auth/which-address`}
          >
            {t('whichAddress')}
          </Link>
        ) : null}
      </div>
    </AuthUIProvider>
  )
}

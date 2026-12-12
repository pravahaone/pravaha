'use client'

import { useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import type { AdditionalFields } from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import { Auth } from '../better-auth-ui/components/auth/auth'
import { AuthUIProvider } from './auth-ui-provider'
import { LinkSignUp } from './link-sign-up'
import { LostSecondStep } from './lost-second-step'
import { useNameFields } from './name-fields'
import { PasskeyStep } from './passkey-step'

type SocialProvider = 'apple' | 'google'

/** A legal document's link in a sentence; its words alone where none is published yet. */
const legalLink = (href: null | string) =>
  function LegalLink(chunks: ReactNode): ReactNode {
    if (!href) return chunks
    return (
      <Link
        className="underline"
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {chunks}
      </Link>
    )
  }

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
  const legal = useMemo(
    () => ({
      age: minimumAge,
      privacy: legalLink(privacyHref),
      terms: legalLink(termsHref),
    }),
    [minimumAge, privacyHref, termsHref],
  )

  const nameFields = useNameFields(requireFirstName)
  const additionalFields = useMemo<AdditionalFields>(
    () => [
      ...nameFields,
      {
        inputType: 'checkbox',
        // One node, so the label's own layout does not split the sentence.
        label: <span>{t.rich('consent.signup', legal)}</span>,
        name: 'acceptedTerms',
        profile: false,
        required: true,
        signUp: true,
        type: 'boolean',
      },
    ],
    [legal, nameFields, t],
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
        {path === 'two-factor' ? <LostSecondStep /> : null}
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

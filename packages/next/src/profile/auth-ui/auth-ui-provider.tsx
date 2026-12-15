'use client'

import { useCallback, useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { AdditionalFields, AuthSocialProvider } from '@better-auth-ui/core'
import { captchaPlugin } from '@better-auth-ui/react/plugins/captcha'

import { getSafeRedirect } from 'payload/shared'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { MIN_PASSWORD_LENGTH } from '@pravahaone/payload-profile/lib'

import { AuthProvider } from '../better-auth-ui/components/auth/auth-provider'
// The copied components read the plugin type this file widens; it is
// imported for that widening, so every program that reaches them has it.
import type {} from '../better-auth-ui/lib/auth/auth-plugin'
import { emailOtpPlugin } from '../better-auth-ui/lib/auth/email-otp-plugin'
import { lastLoginMethodPlugin } from '../better-auth-ui/lib/auth/last-login-method-plugin'
import { magicLinkPlugin } from '../better-auth-ui/lib/auth/magic-link-plugin'
import { passkeyPlugin } from '../better-auth-ui/lib/auth/passkey-plugin'
import { twoFactorPlugin } from '../better-auth-ui/lib/auth/two-factor-plugin'
import { useAuthLocale } from './auth-locale-provider'
import { CurrentUserSync } from './current-user-sync'
import { SignUpTurnstile } from './sign-up-turnstile'

/**
 * Returns the plugins the library's screens run with, set as the server's
 * are: magic link and email code sign in only, email verification and
 * password reset stay links, two-factor may be enrolled without a password,
 * and the captcha is drawn on sign-up alone. On sign-up the passwordless
 * plugins run without their buttons: the sign-up by link is `LinkSignUp`,
 * which sends the terms tick, and the emailed code signs in only.
 */
const plugins = (signUp: boolean) => {
  const passwordless = <T extends { authButtons?: unknown[] }>(plugin: T) =>
    signUp ? { ...plugin, authButtons: [] } : plugin

  return [
    passwordless(magicLinkPlugin()),
    passwordless(
      emailOtpPlugin({
        disableSignUp: true,
        emailVerification: false,
        passwordReset: false,
        signIn: true,
      }),
    ),
    twoFactorPlugin({ allowPasswordless: true }),
    passkeyPlugin(),
    lastLoginMethodPlugin(),
    captchaPlugin({ render: SignUpTurnstile }),
  ]
}

// The avatar comes from a linked account or Gravatar and is not edited on the
// profile card; the name shown is, and profile builds it from the name parts
// until the person changes it. Kept once, here: the library rebuilds its
// config, and the forms reset to it, whenever a value it is given is a new
// object.
const AVATAR = { enabled: false }
const EMAIL_AND_PASSWORD = { name: false, requireEmailVerification: true }
// Where a password is set; the sign-in screen keeps the library's minimum,
// since an older password may be shorter.
const SETS_PASSWORD = {
  ...EMAIL_AND_PASSWORD,
  minPasswordLength: MIN_PASSWORD_LENGTH,
}
const PROFILE = { name: true }
const NO_SOCIAL_PROVIDERS: AuthSocialProvider[] = []

/**
 * The provider every sign-in screen and account card renders inside: the
 * library's, given the site's router, links and paths, and the strings of
 * the `AuthLocaleProvider` above it. `redirectTo` is where a sign-in
 * without its own `?redirectTo=` lands; `additionalFields` are what the
 * sign-up form and the profile card carry; `signUp` and `signIn` say which
 * screen is rendered. What the library's cards change reaches the page
 * through `CurrentUserSync`; a refused sign-in or sign-up shows in its
 * form, and other errors are toasts in the site's one `ToastRegion`.
 */
export const AuthUIProvider = ({
  additionalFields,
  children,
  locale,
  redirectTo = '/account',
  signIn = false,
  signUp = false,
  socialProviders = NO_SOCIAL_PROVIDERS,
}: {
  additionalFields?: AdditionalFields
  children: ReactNode
  locale: string
  redirectTo?: string
  signIn?: boolean
  signUp?: boolean
  socialProviders?: AuthSocialProvider[]
}) => {
  const router = useRouter()
  const authLocale = useAuthLocale()
  const pluginList = useMemo(() => plugins(signUp), [signUp])
  const basePaths = useMemo(
    () => ({ auth: `/${locale}/login`, settings: `/${locale}/account` }),
    [locale],
  )
  const landing = `/${locale}${redirectTo}`
  // The library follows `?redirectTo=` as given; a page off this site lands
  // on the default instead.
  const navigate = useCallback(
    ({ to, replace }: { replace?: boolean; to: string }) => {
      const safe = getSafeRedirect({ fallbackTo: landing, redirectTo: to })
      return replace ? router.replace(safe) : router.push(safe)
    },
    [landing, router],
  )

  return (
    <AuthProvider
      Link={Link}
      authClient={authClient}
      basePaths={basePaths}
      avatar={AVATAR}
      emailAndPassword={signIn ? EMAIL_AND_PASSWORD : SETS_PASSWORD}
      profile={PROFILE}
      locale={authLocale}
      navigate={navigate}
      plugins={pluginList}
      additionalFields={additionalFields}
      redirectTo={landing}
      socialProviders={socialProviders}
    >
      {children}
      <CurrentUserSync />
    </AuthProvider>
  )
}

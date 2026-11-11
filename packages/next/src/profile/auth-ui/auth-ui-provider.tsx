'use client'

import { useCallback, useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { AdditionalFields, AuthSocialProvider } from '@better-auth-ui/core'
import { captchaPlugin } from '@better-auth-ui/react/plugins/captcha'
import { useMessages } from 'next-intl'

import { getSafeRedirect } from 'payload/shared'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import type { ProfileMessages } from '@pravahaone/payload-profile/messages'

import { AuthProvider } from '../better-auth-ui/components/auth/auth-provider'
// The copied components read the plugin type this module widens; it is
// imported for that widening, so every program that reaches them has it.
import type {} from '../better-auth-ui/lib/auth/auth-plugin'
import { emailOtpPlugin } from '../better-auth-ui/lib/auth/email-otp-plugin'
import { lastLoginMethodPlugin } from '../better-auth-ui/lib/auth/last-login-method-plugin'
import { magicLinkPlugin } from '../better-auth-ui/lib/auth/magic-link-plugin'
import { passkeyPlugin } from '../better-auth-ui/lib/auth/passkey-plugin'
import { twoFactorPlugin } from '../better-auth-ui/lib/auth/two-factor-plugin'
import { CurrentUserSync } from './current-user-sync'
import { authLocaleFrom } from './locale'
import { SignUpTurnstile } from './sign-up-turnstile'

/**
 * The plugins the library's screens run with, set as the server's are:
 * magic link and email code sign in only, email verification and password
 * reset stay links, two-factor may be enrolled without a password, and the
 * captcha is drawn on sign-up alone. On sign-up the passwordless plugins
 * run without their buttons: both sign in only.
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

// The avatar comes from a linked account or Gravatar, and `name` is composed
// from its parts; neither is edited on the profile card. Kept once, here: the
// library rebuilds its config, and the forms reset to it, whenever a value it
// is given is a new object.
const AVATAR = { enabled: false }
const EMAIL_AND_PASSWORD = { name: false, requireEmailVerification: true }
const PROFILE = { name: false }
const NO_SOCIAL_PROVIDERS: AuthSocialProvider[] = []

/**
 * The provider every sign-in screen and account card renders inside: the
 * library's, given the site's router, links, paths and profile's strings
 * for `locale`. `redirectTo` is where a sign-in without a `?redirectTo=` of
 * its own lands; `additionalFields` are what the sign-up form and the
 * profile card carry; `signUp` says the sign-up screen is the one rendered.
 * What the library's cards change reaches the page through
 * `CurrentUserSync`; a refused sign-in or sign-up shows in its form,
 * keeping what was typed, and its other errors are sonner toasts in the
 * site's one `ToastRegion`.
 */
export const AuthUIProvider = ({
  additionalFields,
  children,
  locale,
  redirectTo = '/account',
  signUp = false,
  socialProviders = NO_SOCIAL_PROVIDERS,
}: {
  additionalFields?: AdditionalFields
  children: ReactNode
  locale: string
  redirectTo?: string
  signUp?: boolean
  socialProviders?: AuthSocialProvider[]
}) => {
  const router = useRouter()
  const messages = useMessages() as unknown as ProfileMessages
  const authLocale = useMemo(
    () => authLocaleFrom(locale, messages.profile.authUI),
    [locale, messages],
  )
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
      emailAndPassword={EMAIL_AND_PASSWORD}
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

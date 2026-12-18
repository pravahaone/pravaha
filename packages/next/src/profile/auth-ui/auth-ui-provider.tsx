'use client'

import { useCallback, useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { AdditionalFields, AuthSocialProvider } from '@better-auth-ui/core'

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
import {
  EVERY_WAY_IN,
  type ProfileAuthOptions,
  type SignInWays,
} from './profile-auth-options'
import { profileAuthPlugin, profileJoinLinePlugin } from './profile-auth-plugin'

/** What a screen tells `buildAuthPlugins` about itself. */
export type AuthScreen = ProfileAuthOptions & {
  /** Whether the screen is the sign-up form. */
  signUp: boolean
}

/**
 * Returns the plugins the library's screens run with, set as the server's
 * are: magic link and email code sign in only, email verification and
 * password reset stay links, and two-factor may be enrolled without a
 * password.
 *
 * - The project's own plugin comes first: the library draws the view of the
 *   first plugin that has one, and the second-step page is the project's.
 * - It carries the bot check on the screens the server asks one of, the
 *   sign-up form and the sign-up by emailed link.
 * - On the sign-up form the passwordless plugins run without their buttons:
 *   their buttons do not look at the view they are drawn in, the emailed
 *   code signs in only, and the sign-up by link is a screen of its own.
 * - The challenge offers a backup code only to an account the server says
 *   has had any.
 * - A way in the site turned off (`ways`) has no plugin here, as it has
 *   none, or no open route, on the server.
 */
export const buildAuthPlugins = ({ signUp, ...options }: AuthScreen) => {
  const passwordless = <T extends { authButtons?: unknown[] }>(plugin: T) =>
    signUp ? { ...plugin, authButtons: [] } : plugin

  const { ways } = options
  return [
    profileAuthPlugin(options),
    ...(ways.emailLink ? [passwordless(magicLinkPlugin())] : []),
    ...(ways.emailCode
      ? [
          passwordless(
            emailOtpPlugin({
              disableSignUp: true,
              emailVerification: false,
              passwordReset: false,
              signIn: true,
            }),
          ),
        ]
      : []),
    twoFactorPlugin({
      allowPasswordless: true,
      ...(options.secondSteps
        ? { backupCodes: options.secondSteps.backupCodes }
        : {}),
    }),
    ...(ways.passkey ? [passkeyPlugin()] : []),
    lastLoginMethodPlugin(),
    // Joining by the emailed link, where there is no sign-up form to say it.
    ...(!ways.password && ways.emailLink ? [profileJoinLinePlugin()] : []),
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
// A site with passwords off: the library then draws no password form.
const NO_PASSWORD = { ...EMAIL_AND_PASSWORD, enabled: false }
const PROFILE = { name: true }
const NO_SOCIAL_PROVIDERS: AuthSocialProvider[] = []
// The account pages: no sign-in screen's part is drawn on them.
const ACCOUNT_SCREEN: AuthScreen = {
  botCheck: false,
  links: { minimumAge: 0, privacyHref: null, termsHref: null },
  secondSteps: undefined,
  signUp: false,
  ways: EVERY_WAY_IN,
}

/**
 * The provider every sign-in screen and account card renders inside: the
 * library's, given the site's router, links and paths, and the strings of
 * the `AuthLocaleProvider` above it. `redirectTo` is where a sign-in
 * without its own `?redirectTo=` lands; `additionalFields` are what the
 * sign-up form and the profile card carry; `signIn` says the sign-in screen
 * is rendered, and `screen` what the plugins need to know of the screen;
 * an account page gives the site's `ways` in alone.
 * What the library's cards change reaches the page through
 * `CurrentUserSync`; a refused sign-in or sign-up shows in its form, and
 * other errors are toasts in the site's one `ToastRegion`.
 */
export const AuthUIProvider = ({
  additionalFields,
  children,
  locale,
  redirectTo = '/account',
  screen,
  signIn = false,
  socialProviders = NO_SOCIAL_PROVIDERS,
  ways = EVERY_WAY_IN,
}: {
  additionalFields?: AdditionalFields
  children: ReactNode
  locale: string
  redirectTo?: string
  /** Kept by the caller: a new object rebuilds the library's config. */
  screen?: AuthScreen
  signIn?: boolean
  socialProviders?: AuthSocialProvider[]
  /** The site's ways in, for an account page; a `screen` carries its own. */
  ways?: SignInWays
}) => {
  const router = useRouter()
  const authLocale = useAuthLocale()
  const { emailCode, emailLink, passkey, password } = screen?.ways ?? ways
  const pluginList = useMemo(
    () =>
      buildAuthPlugins(
        screen ?? {
          ...ACCOUNT_SCREEN,
          ways: { emailCode, emailLink, passkey, password },
        },
      ),
    [emailCode, emailLink, passkey, password, screen],
  )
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
      emailAndPassword={
        password ? (signIn ? EMAIL_AND_PASSWORD : SETS_PASSWORD) : NO_PASSWORD
      }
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

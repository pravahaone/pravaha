'use client'

import { useEffect } from 'react'
import { createAuthPlugin, getAuthLinkURL } from '@better-auth-ui/core'
import { twoFactorPlugin } from '@better-auth-ui/core/plugins/two-factor'
import {
  useAuth,
  useFetchOptions,
  type AuthButtonProps,
} from '@better-auth-ui/react'
import { useTranslations } from 'next-intl'

import {
  Turnstile,
  turnstileEnabled,
  useHydrated,
} from '@pravahaone/core/react'
import { LINK_SIGN_UP_PATH } from '@pravahaone/payload-profile/lib'
import { FieldDescription } from '@pravahaone/ui/components/ui/field'

import { LinkSignUpView } from './link-sign-up-view'
import {
  PROFILE_AUTH_PLUGIN_ID,
  useProfileAuthOptions,
  type ProfileAuthOptions,
} from './profile-auth-options'
import { SecondStepView } from './second-step-view'

/**
 * The bot check the library draws in a form that takes one. Its token goes
 * to the library, which sends it with the form's request as
 * `x-captcha-response` and asks for a new one after each attempt.
 */
const BotCheck = () => {
  const { registerReset, setCaptchaToken } = useFetchOptions()

  useEffect(
    () => () => {
      setCaptchaToken(undefined)
      registerReset(null)
    },
    [registerReset, setCaptchaToken],
  )

  return (
    <Turnstile
      onReady={(reset) => registerReset(reset)}
      onToken={(token) => setCaptchaToken(token ?? undefined)}
    />
  )
}

/** Where the sign-up by emailed link is, carrying where the visitor was going. */
const useLinkSignUp = () => {
  const { basePaths, redirectTo } = useAuth()
  // Where the visitor was going is in the address, which the server's HTML
  // cannot know: the link is drawn anew once the page runs, so it carries it.
  const hydrated = useHydrated()
  return {
    href: getAuthLinkURL(`${basePaths.auth}/${LINK_SIGN_UP_PATH}`, redirectTo),
    key: hydrated ? 'page' : 'server',
  }
}

/**
 * Under the sign-up form's button, the one quiet line to the sign-up by
 * emailed link, on a site that has the emailed link on. The library draws
 * every plugin's buttons in every form and says which.
 */
const LinkSignUpLine = ({ view }: AuthButtonProps) => {
  const t = useTranslations('profile.auth.linkSignUp')
  const { Link } = useAuth()
  const { ways } = useProfileAuthOptions()
  const { href, key } = useLinkSignUp()

  return view === 'signUp' && ways.emailLink ? (
    <Link
      className="text-center text-sm underline underline-offset-4"
      href={href}
      key={key}
    >
      {t('title')}
    </Link>
  ) : null
}

/** The views the library draws for sign-in on a site with passwords off. */
const PASSWORDLESS_SIGN_IN_VIEWS = ['signIn', 'magicLink', 'emailOtp']

/**
 * On a site with passwords off there is no sign-up form, and the library
 * leaves its "Need to create an account? Sign up" out. The line stands
 * under the sign-in forms' buttons, in the library's own words, and leads
 * to the sign-up by emailed link.
 */
const JoinLine = ({ view }: AuthButtonProps) => {
  const { localization, Link } = useAuth()
  const { href, key } = useLinkSignUp()

  return view && PASSWORDLESS_SIGN_IN_VIEWS.includes(view) ? (
    <FieldDescription className="text-center">
      {localization.auth.needToCreateAnAccount}{' '}
      <Link className="underline underline-offset-4" href={href} key={key}>
        {localization.auth.signUp}
      </Link>
    </FieldDescription>
  ) : null
}

/**
 * The line to joining on a site with passwords off, as the last of the
 * list: the library draws the plugins' buttons in the list's order, and
 * `profileAuthPlugin` has to be first for its views.
 */
export const profileJoinLinePlugin = createAuthPlugin(
  `${PROFILE_AUTH_PLUGIN_ID}JoinLine`,
  () => ({ authButtons: [JoinLine] }),
)

/**
 * The project's own additions to the library's sign-in screens, as one
 * plugin of the library's own kind:
 *
 * - the second-step page (`views.auth.twoFactor`), drawn from the server's
 *   list for the pending sign-in. It stands before the library's two-factor
 *   plugin in the list, since the first plugin with a view draws it;
 * - the sign-up by emailed link, a view of its own
 *   (`views.auth.linkSignUp`), and the line that leads to it, on a site
 *   that has the emailed link on;
 * - the bot check (`captchaComponent`), on the screens the server asks one
 *   of.
 */
export const profileAuthPlugin = createAuthPlugin(
  PROFILE_AUTH_PLUGIN_ID,
  (options: ProfileAuthOptions) => ({
    ...options,
    authButtons: [LinkSignUpLine],
    captchaComponent:
      options.botCheck && turnstileEnabled ? <BotCheck /> : undefined,
    viewPaths: {
      auth: {
        ...(options.ways.emailLink ? { linkSignUp: LINK_SIGN_UP_PATH } : {}),
        twoFactor: twoFactorPlugin().viewPaths.auth.twoFactor,
      },
    },
    views: {
      auth: {
        ...(options.ways.emailLink ? { linkSignUp: LinkSignUpView } : {}),
        twoFactor: SecondStepView,
      },
    },
  }),
)

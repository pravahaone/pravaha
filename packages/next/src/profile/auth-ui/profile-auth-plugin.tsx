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

import { LinkSignUpView } from './link-sign-up-view'
import {
  PROFILE_AUTH_PLUGIN_ID,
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

/**
 * Under the sign-up form's button, the one quiet line to the sign-up by
 * emailed link. The library draws every plugin's buttons in every form and
 * says which; this one is the sign-up form's alone.
 */
const LinkSignUpLine = ({ view }: AuthButtonProps) => {
  const t = useTranslations('profile.auth.linkSignUp')
  const { basePaths, redirectTo, Link } = useAuth()
  // Where the visitor was going is in the address, which the server's HTML
  // cannot know: the link is drawn anew once the page runs, so it carries it.
  const hydrated = useHydrated()
  if (view !== 'signUp') return null
  return (
    <Link
      className="text-center text-sm underline underline-offset-4"
      key={hydrated ? 'page' : 'server'}
      href={getAuthLinkURL(
        `${basePaths.auth}/${LINK_SIGN_UP_PATH}`,
        redirectTo,
      )}
    >
      {t('title')}
    </Link>
  )
}

/**
 * The project's own additions to the library's sign-in screens, as one
 * plugin of the library's own kind:
 *
 * - the second-step page (`views.auth.twoFactor`), drawn from the server's
 *   list for the pending sign-in. It stands before the library's two-factor
 *   plugin in the list, since the first plugin with a view draws it;
 * - the sign-up by emailed link, a view of its own
 *   (`views.auth.linkSignUp`), and the line on the sign-up form that leads
 *   to it;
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
        linkSignUp: LINK_SIGN_UP_PATH,
        twoFactor: twoFactorPlugin().viewPaths.auth.twoFactor,
      },
    },
    views: {
      auth: { linkSignUp: LinkSignUpView, twoFactor: SecondStepView },
    },
  }),
)

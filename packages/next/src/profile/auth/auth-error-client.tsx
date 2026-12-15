'use client'

import Link from 'next/link'
import {
  getAuthResultMessage,
  parseAuthResult,
  viewPaths,
} from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import { buildSignInPath } from '@pravahaone/payload-profile/lib'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import { useAuthLocale } from '../auth-ui/auth-locale-provider'
import { useAuthErrorMessage } from '../hooks/use-auth-error-message'

/**
 * The `?error=` codes this page words itself: the profile plugin's own
 * sign-in steps, which Better Auth and its UI library do not know, and one
 * the library words wrongly for this site.
 */
const OWN_KEYS = {
  // `validateUserInfo` refuses a provider's address that is already in
  // `users.emails`, the same person's own verified secondary address
  // included, which is why the copy points at connecting the method from
  // account settings.
  EMAIL_CLAIMED_BY_ANOTHER_PROFILE: 'oauthErrors.emailClaimed',
  // An emailed link or a provider proved who the person is, and their
  // account signs in with two factors.
  SIGN_IN_NEEDS_TWO_FACTORS: 'oauthErrors.twoFactorsNeeded',
  // Better Auth's code, worded here: the library's text says the provider's
  // account is someone else's, where it is this person's, not yet connected.
  account_not_linked: 'oauthErrors.notLinked',
} as const satisfies Record<string, string>

const isOwnCode = (code: string): code is keyof typeof OWN_KEYS =>
  Object.hasOwn(OWN_KEYS, code)

/**
 * What went wrong with a sign-in through another provider, in the visitor's
 * language, and the way back. `code` is the page's `?error=`, read on the
 * server and handed in, so the page renders the same on the server and in
 * the browser.
 */
export const AuthErrorClient = ({
  code,
  locale,
}: {
  code: null | string
  locale: string
}) => {
  const t = useTranslations('profile.auth')
  const { localization } = useAuthLocale()
  const authError = useAuthErrorMessage()
  // The profile plugin's other codes (the two-step reset's outcomes) keep
  // their `profile.authErrors` message; the UI library words the rest, in
  // the locale's pack, and one it does not know as a generic failure.
  const library = getAuthResultMessage(
    parseAuthResult(new URLSearchParams(code ? { error: code } : {}), 'danger'),
    localization,
  )
  const own = code && isOwnCode(code) ? t(OWN_KEYS[code]) : null
  const worded = own ?? authError({ code }, '')

  return (
    <div className="flex flex-col gap-6">
      {worded ? (
        <p>{worded}</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-medium">{library.title}</p>
          <p>{library.description}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {/* A link styled as a button, not Base UI's Button rendering a link,
            which gives the link a button's role. */}
        <Link
          className={buttonVariants({ variant: 'default' })}
          href={buildSignInPath(locale)}
        >
          {t('links.backToSignIn')}
        </Link>
        {/* Where an account with no password yet sets one. */}
        {code === 'SIGN_IN_NEEDS_TWO_FACTORS' && (
          <Link
            className={buttonVariants({ variant: 'outline' })}
            href={`/${locale}/login/${viewPaths.auth.forgotPassword}`}
          >
            {localization.auth.forgotPasswordLink}
          </Link>
        )}
      </div>
    </div>
  )
}

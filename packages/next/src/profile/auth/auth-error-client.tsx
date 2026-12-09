'use client'

import Link from 'next/link'
import { viewPaths } from '@better-auth-ui/core'
import { useTranslations } from 'next-intl'

import { signInPath } from '@pravahaone/payload-profile/lib'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import { useAuthErrorMessage } from '../hooks/use-auth-error-message'

/**
 * Friendly copy for the `?error=` codes Better Auth's OAuth callback can
 * redirect here with. Better Auth adds codes between releases, so this map
 * is never exhaustive. A code it does not hold is looked up among the
 * `profile.authErrors` messages, and one found in neither falls through to
 * `GENERIC_KEY`.
 * Written for the person seeing this, not the developer debugging it: no
 * error codes, no jargon, and no exposure of `?error_description=` (which
 * can carry a raw provider-side error string). The page shows only a
 * plain-language explanation and a way back.
 */
const ERROR_KEYS = {
  no_code: 'oauthErrors.noCode',
  oauth_provider_not_found: 'oauthErrors.providerNotFound',
  issuer_missing: 'oauthErrors.issuer',
  issuer_mismatch: 'oauthErrors.issuer',
  invalid_code: 'oauthErrors.invalidCode',
  nonce_binding_missing: 'oauthErrors.nonceExpired',
  unable_to_get_user_info: 'oauthErrors.userInfo',
  no_callback_url: 'oauthErrors.noCallbackUrl',
  unable_to_link_account: 'oauthErrors.linkFailed',
  email_does_not_match: 'oauthErrors.emailMismatch',
  account_already_linked_to_different_user: 'oauthErrors.alreadyLinked',
  // An account holds the address but Better Auth will not link the provider
  // to it, as when that account has not confirmed its address.
  account_not_linked: 'oauthErrors.notLinked',
  email_not_found: 'oauthErrors.emailNotFound',
  email_not_verified: 'oauthErrors.emailNotVerified',
  internal_server_error: 'oauthErrors.serverError',
  // Not a Better Auth built-in: this package's own `validateUserInfo` code,
  // thrown when the OAuth provider's email is already claimed in
  // `users.emails`. That includes the same person's own profile, as a
  // verified secondary address never linked to this provider account, which
  // is why the copy points at connecting the method from account settings.
  EMAIL_CLAIMED_BY_ANOTHER_PROFILE: 'oauthErrors.emailClaimed',
  // This package's own too: an emailed link or a provider proved who the
  // person is, and their account signs in with two factors.
  SIGN_IN_NEEDS_TWO_FACTORS: 'oauthErrors.twoFactorsNeeded',
} as const satisfies Record<string, string>

const GENERIC_KEY = 'oauthErrors.generic'

const isKnownCode = (code: string): code is keyof typeof ERROR_KEYS =>
  Object.hasOwn(ERROR_KEYS, code)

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
  const tKit = useTranslations('profile.authUI.core.auth')
  const authError = useAuthErrorMessage()
  const message =
    code && isKnownCode(code)
      ? t(ERROR_KEYS[code])
      : authError({ code }, t(GENERIC_KEY))

  return (
    <div className="flex flex-col gap-6">
      <p>{message}</p>
      <div className="flex flex-wrap gap-3">
        {/* A link styled as a button, not Base UI's Button rendering a link,
            which gives the link a button's role. */}
        <Link
          className={buttonVariants({ variant: 'default' })}
          href={signInPath(locale)}
        >
          {t('links.backToSignIn')}
        </Link>
        {/* Where an account with no password yet sets one. */}
        {code === 'SIGN_IN_NEEDS_TWO_FACTORS' && (
          <Link
            className={buttonVariants({ variant: 'outline' })}
            href={`/${locale}/login/${viewPaths.auth.forgotPassword}`}
          >
            {tKit('forgotPasswordLink')}
          </Link>
        )}
      </div>
    </div>
  )
}

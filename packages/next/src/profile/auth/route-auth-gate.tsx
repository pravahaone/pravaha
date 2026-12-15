'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { buildSignInPath } from '@pravahaone/payload-profile/lib'

/**
 * The page's half of a signed-in-only area. The site's proxy sends a
 * visitor with no session cookie to sign in before the page is served;
 * what reaches here without a member is a cookie that has expired or been
 * revoked, and this says so, in the area's own words, with the way back
 * to sign in and then here. While the member resolves it shows `loading`.
 *
 * `children` is a plain node, never a render-prop function: a hook called
 * inside a callback would run conditionally relative to this component's
 * own, and React throws the moment the member resolves. Content that
 * needs the member reads it with `useCurrentUser()` itself.
 */
export const RouteAuthGate = ({
  children,
  loading,
  locale,
  message,
  redirectTo,
}: {
  children: ReactNode
  /** Shown while the member resolves; the area's own words. */
  loading: string
  locale: string
  /** Why this page needs an account, in the area's own words. */
  message: string
  /** Where signing in returns to; the page itself unless said. */
  redirectTo?: string
}) => {
  const t = useTranslations('profile')
  const pathname = usePathname()
  const { isLoading, user } = useCurrentUser()

  if (isLoading) {
    return <p className="text-sm opacity-70">{loading}</p>
  }

  if (!user) {
    return (
      <div className="flex flex-col gap-4">
        <p>{message}</p>
        <Link
          className="underline"
          href={buildSignInPath(locale, redirectTo ?? pathname)}
        >
          {t('auth.submit.signin')}
        </Link>
      </div>
    )
  }

  return children
}

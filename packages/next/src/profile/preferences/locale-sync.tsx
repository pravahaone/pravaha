'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import {
  isLocaleCode,
  swapLocaleInPath,
  type SiteLocale,
} from '@pravahaone/core'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'

/**
 * A component that takes a signed-in member to the language their account
 * prefers, once per browser tab per sign-in. It acts at sign-in only: a
 * switch made afterwards is never undone. Client-side, for the same reason
 * `useCurrentUser` is, so pages stay static.
 */
export const LocaleSync = ({ locales }: { locales: readonly SiteLocale[] }) => {
  const { user } = useCurrentUser()
  const pathname = usePathname() || '/'
  const router = useRouter()

  useEffect(() => {
    if (!user) return

    const marker = `localeSynced:${user.id}`

    // Storage can throw (private browsing, some test runners); the worst
    // case is a re-check on the next page load.
    let alreadyChecked = false
    try {
      alreadyChecked = sessionStorage.getItem(marker) === '1'
    } catch {
      // Treated as not yet checked.
    }
    if (alreadyChecked) return

    const segments = pathname.split('/')
    const current = isLocaleCode(locales, segments[1]) ? segments[1] : null
    const preferred = isLocaleCode(locales, user.preferredLocale)
      ? user.preferredLocale
      : null

    if (preferred && current && current !== preferred) {
      router.replace(swapLocaleInPath(locales, pathname, preferred))
    }

    try {
      sessionStorage.setItem(marker, '1')
    } catch {
      // Nothing persisted, nothing broken.
    }
  }, [user, pathname, router, locales])

  return null
}

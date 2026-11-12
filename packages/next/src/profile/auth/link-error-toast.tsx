'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@pravahaone/ui/components/feedback/toast-region'

/** The pages that read `?error=` themselves and word it on the page. */
const READ_HERE = [/\/auth\/error$/, /\/login\/[^/]+$/]

/**
 * The toast a failed email link shows. Better Auth sends a verification or
 * change-of-address link that fails back to its `callbackURL` with
 * `?error=<CODE>` (`TOKEN_EXPIRED`, `INVALID_TOKEN`, `USER_NOT_FOUND`,
 * `INVALID_USER`), which can be any page. Mounted once in the site shell,
 * it words a code the profile module has a message for, in the page's
 * language, and takes the parameter out of the URL so a reload does not
 * repeat it. Any other `error` is left alone, since it may be a page's own.
 * Read from `window.location` after load, so a static page stays static.
 */
export const LinkErrorToast = () => {
  const t = useTranslations('profile.authErrors')

  useEffect(() => {
    const url = new URL(window.location.href)
    const code = url.searchParams.get('error')
    if (!code || !/^[A-Z_]+$/.test(code)) return
    if (READ_HERE.some((pattern) => pattern.test(url.pathname))) return
    const key = `codes.${code}` as Parameters<typeof t.has>[0]
    if (!t.has(key)) return
    const message = t(key as Parameters<typeof t>[0])
    // After the commit, once the toast region beside the page listens. The
    // parameter goes with the toast, so an effect run twice in development
    // still finds it the second time.
    const timer = window.setTimeout(() => {
      url.searchParams.delete('error')
      window.history.replaceState(window.history.state, '', url)
      toast.error(message, { id: `link-error-${code}` })
    })
    return () => window.clearTimeout(timer)
  }, [t])

  return null
}

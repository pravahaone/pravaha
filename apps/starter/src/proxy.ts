import { createSiteProxy } from '@pravahaone/next/proxy'

import { defaultLocale, locales } from '@/i18n/locales'
import { needsSession } from '@/lib/auth/protected-routes'
import { ADMIN_ROUTE } from '@/routes'

/**
 * Prefixes every page path with a locale, and sends a visitor without a
 * session from a signed-in-only area to sign-in (`createSiteProxy`).
 */
export const proxy = createSiteProxy({
  adminRoute: ADMIN_ROUTE,
  defaultLocale,
  locales,
  needsSession,
})

/**
 * The paths the proxy runs on: every path but the API, the panel, Payload's
 * preview handlers under `/next/` and Next's static assets, so the proxy
 * never buffers an upload's body; `createSiteProxy` passes the other
 * unprefixed paths through itself. A literal, as Next reads it at build.
 */
export const config = {
  matcher: [
    '/((?!(?:api|admin)(?:/|$)|next/|_next/static|_next/image|favicon.ico).*)',
  ],
}

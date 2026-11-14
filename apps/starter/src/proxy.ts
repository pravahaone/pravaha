import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'

import { signInPath } from '@pravahaone/payload-profile/lib'

import { defaultLocale, isLocale } from '@/i18n/locales'
import { needsSession } from '@/lib/auth/protected-routes'
import { ADMIN_ROUTE } from '@/routes'

// A literal file (favicon.ico, robots.txt, sitemap.xml) is never prefixed.
const HAS_FILE_EXTENSION = /\.[^/]+$/

// First segments that serve a machine rather than a reader: media and the
// site's and Next's internals.
const UNPREFIXED = new Set(['_next', '_vercel', 'media'])

// A Better Auth error code, as a link from an email that failed brings it
// back to the page the link names (`?error=TOKEN_EXPIRED`).
const LINK_ERROR = /^[A-Z_]+$/

function detectPreferredLocale(request: NextRequest) {
  const header = request.headers.get('accept-language')
  if (!header) return undefined

  const preferred = header
    .split(',')
    .map((part) => part.split(';')[0]?.trim().toLowerCase())
    .map((tag) => tag?.split('-')[0])

  return preferred.find((code) => isLocale(code))
}

/**
 * Prefixes every page path with a locale, and sends a visitor without a
 * session from a signed-in-only area to sign-in.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const firstSegment = pathname.split('/')[1] ?? ''

  // Never locale-prefixed, besides what the matcher leaves out: the panel
  // wherever a site moves it, media, the site's and Next's internals
  // and literal files. A route handler that serves a machine
  // rather than a reader is listed here, or it is prefixed and answers with
  // the site's styled 404.
  if (
    pathname === ADMIN_ROUTE ||
    pathname.startsWith(`${ADMIN_ROUTE}/`) ||
    UNPREFIXED.has(firstSegment) ||
    HAS_FILE_EXTENSION.test(pathname)
  ) {
    return NextResponse.next()
  }

  // A signed-in-only area without a session cookie goes to sign-in. Presence
  // only, no database read: an expired cookie meets the page's own gate. A
  // failed email link to such a page goes to the auth screens' error view,
  // which words the code.
  if (isLocale(firstSegment)) {
    const path = pathname.slice(firstSegment.length + 1) || '/'
    if (
      needsSession(path, request.nextUrl.searchParams) &&
      !getSessionCookie(request)
    ) {
      const signIn = request.nextUrl.clone()
      const linkError = request.nextUrl.searchParams.get('error')
      if (linkError !== null && LINK_ERROR.test(linkError)) {
        const rest = new URLSearchParams(request.nextUrl.search)
        rest.delete('error')
        const query = rest.toString()
        signIn.pathname = `/${firstSegment}/login/error`
        signIn.search = new URLSearchParams({
          error: linkError,
          redirectTo: `${pathname}${query ? `?${query}` : ''}`,
        }).toString()
      } else {
        signIn.pathname = signInPath(firstSegment)
        signIn.search = new URLSearchParams({
          redirectTo: `${pathname}${request.nextUrl.search}`,
        }).toString()
      }
      return NextResponse.redirect(signIn)
    }
    return NextResponse.next()
  }

  // Every locale, the default included, is prefixed: an unprefixed path goes
  // to the visitor's Accept-Language locale, else the default.
  const locale = detectPreferredLocale(request) ?? defaultLocale
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`

  return NextResponse.redirect(url)
}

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

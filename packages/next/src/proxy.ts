import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { hasLocale } from 'next-intl'
import createMiddleware from 'next-intl/middleware'
import { defineRouting } from 'next-intl/routing'

import { buildSignInPath } from '@pravahaone/payload-profile/lib'

// A literal file (favicon.ico, robots.txt, sitemap.xml) is never prefixed.
const HAS_FILE_EXTENSION = /\.[^/]+$/

// First segments that serve a machine rather than a reader: media, the
// site's and Next's internals, and the well-known URIs (RFC 8615), where an
// agent's OAuth client looks for metadata first.
const UNPREFIXED = new Set(['.well-known', '_next', '_vercel', 'media'])

// A Better Auth error code, as a link from an email that failed brings it
// back to the page the link names (`?error=TOKEN_EXPIRED`).
const LINK_ERROR = /^[A-Z_]+$/

/** What the site's proxy needs to know of the site. */
export type SiteProxyOptions = {
  /** The admin panel's path, as the site's `routes.ts` names it. */
  adminRoute: string
  defaultLocale: string
  locales: readonly string[]
  /** Whether a path, without its locale, is for signed-in members only. */
  needsSession: (path: string, searchParams: URLSearchParams) => boolean
}

/**
 * Returns the site's proxy: it prefixes every page path with a locale, and
 * sends a visitor without a session from a signed-in-only area to sign-in.
 * A site's `src/proxy.ts` exports it with the `config.matcher` Next reads.
 *
 * @example
 * export const proxy = createSiteProxy({ adminRoute, defaultLocale,
 *   locales, needsSession })
 */
export const createSiteProxy = ({
  adminRoute,
  defaultLocale,
  locales,
  needsSession,
}: SiteProxyOptions) => {
  // next-intl's matcher, for an unprefixed path; no cookie, no `Link` header.
  const prefixLocale = createMiddleware(
    defineRouting({
      alternateLinks: false,
      defaultLocale,
      localeCookie: false,
      localePrefix: 'always',
      locales,
    }),
  )

  return (request: NextRequest) => {
    const { pathname } = request.nextUrl
    const firstSegment = pathname.split('/')[1] ?? ''

    // Never locale-prefixed, besides what the matcher leaves out: the panel
    // wherever a site moves it, media, the site's and Next's internals and
    // literal files. A route handler that serves a machine rather than a
    // reader is listed here, or it answers the styled 404.
    if (
      pathname === adminRoute ||
      pathname.startsWith(`${adminRoute}/`) ||
      UNPREFIXED.has(firstSegment) ||
      HAS_FILE_EXTENSION.test(pathname)
    ) {
      return NextResponse.next()
    }

    // A signed-in-only area without a session cookie goes to sign-in.
    // Presence only, no database read: the page itself refuses an expired
    // cookie. A failed email link to such a page goes to the auth screens'
    // error view, which words the code.
    if (hasLocale(locales, firstSegment)) {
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
          signIn.pathname = buildSignInPath(firstSegment)
          signIn.search = new URLSearchParams({
            redirectTo: `${pathname}${request.nextUrl.search}`,
          }).toString()
        }
        return NextResponse.redirect(signIn)
      }
      return NextResponse.next()
    }

    // Every locale, the default included, is prefixed.
    return prefixLocale(request)
  }
}

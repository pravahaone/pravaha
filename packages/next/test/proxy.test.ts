import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { createSiteProxy } from '../src/proxy'

const proxy = createSiteProxy({
  adminRoute: '/admin',
  defaultLocale: 'en',
  locales: ['en', 'es'],
  needsSession: (path) => path.startsWith('/account'),
})

const visit = (path: string, cookie?: string) =>
  proxy(
    new NextRequest(`https://example.com${path}`, {
      headers: cookie ? { cookie } : {},
    }),
  )

const location = (response: Response) => {
  const to = response.headers.get('location')
  return to ? new URL(to) : undefined
}

describe("the site's proxy", () => {
  it('leaves the panel, media, well-known paths and files as they are', () => {
    for (const path of [
      '/admin',
      '/admin/collections/pages',
      '/media/photo.jpg',
      '/.well-known/oauth-protected-resource',
      '/robots.txt',
    ]) {
      expect(visit(path).headers.get('x-middleware-next'), path).toBe('1')
    }
  })

  it('prefixes a page with the default language', () => {
    const response = visit('/about')
    expect(location(response)?.pathname).toBe('/en/about')
  })

  it('sends a visitor without a session to sign-in, and keeps where they were going', () => {
    const to = location(visit('/es/account/security?tab=keys'))
    expect(to?.pathname).toBe('/es/login/sign-in')
    expect(to?.searchParams.get('redirectTo')).toBe(
      '/es/account/security?tab=keys',
    )
  })

  it("sends a failed emailed link's code to the error view", () => {
    const to = location(visit('/en/account?error=TOKEN_EXPIRED&x=1'))
    expect(to?.pathname).toBe('/en/login/error')
    expect(to?.searchParams.get('error')).toBe('TOKEN_EXPIRED')
    expect(to?.searchParams.get('redirectTo')).toBe('/en/account?x=1')
  })

  it('lets a visitor with a session cookie through', () => {
    const response = visit(
      '/en/account',
      'better-auth.session_token=a-token.a-signature',
    )
    expect(response.headers.get('x-middleware-next')).toBe('1')
  })
})

import { buildCustomRoute as manifestRoute } from 'next/dist/lib/build-custom-route'
import { buildCustomRoute } from 'next/dist/server/lib/router-utils/filesystem'
import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy } from '../src/csp'

const rules = (
  env: Record<string, string> = {},
  serverUrl = 'https://example.com',
) =>
  contentSecurityPolicy({
    adminRoute: '/admin',
    env,
    serverUrl,
    site: { 'connect-src': ['https://tiles.openfreemap.org'] },
  })

const policyOf = (rule: ReturnType<typeof rules>[number]) =>
  rule.headers.find((header) => header.key === 'Content-Security-Policy')!.value

const directive = (policy: string, name: string) =>
  policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? ''

/** Whether `next start` and the routes manifest both apply `source` to `path`. */
const matches = (source: string, path: string) => {
  const served = Boolean(
    buildCustomRoute('header', { headers: [], source }, '', false).match(path),
  )
  const manifest = new RegExp(
    manifestRoute('header', { headers: [], source }).regex,
  ).test(path)
  expect(served).toBe(manifest)
  return served
}

describe('the content-security policy', () => {
  it('sends the pages and the panel one policy each, and the API none', () => {
    const [pages, panel] = rules()
    const paths = {
      '/': 'pages',
      '/en': 'pages',
      '/en/account': 'pages',
      '/administration': 'pages',
      '/_next/static/chunks/main.js': 'pages',
      '/admin': 'panel',
      '/admin/collections/x': 'panel',
      '/api': 'none',
      '/api/users': 'none',
    }
    for (const [path, rule] of Object.entries(paths)) {
      expect(
        [matches(pages!.source, path), matches(panel!.source, path)],
        path,
      ).toEqual([rule === 'pages', rule === 'panel'])
    }
  })

  it('allows eval in development only, and upgrades requests on an https site only', () => {
    const [pages] = rules()
    expect(policyOf(pages!)).not.toContain('unsafe-eval')
    expect(policyOf(pages!)).toMatch(/; upgrade-insecure-requests$/)
    expect(policyOf(rules({ NODE_ENV: 'development' })[0]!)).toContain(
      "'unsafe-eval'",
    )
    expect(policyOf(rules({}, 'http://localhost:3000')[0]!)).not.toContain(
      'upgrade-insecure-requests',
    )
  })

  it('adds a service where its variable is set, to the side that loads it', () => {
    const [pages, panel] = rules()
    expect(directive(policyOf(pages!), 'script-src')).toBe(
      "script-src 'self' 'unsafe-inline'",
    )
    expect(directive(policyOf(pages!), 'connect-src')).toBe(
      "connect-src 'self' https://tiles.openfreemap.org",
    )
    expect(policyOf(panel!)).toContain('https://cdn.jsdelivr.net')
    expect(policyOf(pages!)).not.toContain('jsdelivr')
    expect(policyOf(panel!)).not.toContain('stripe')

    const [all, staff] = rules({
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: 'key',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'key',
      S3_ENDPOINT: 'https://account.r2.example',
      STORAGE_PROVIDER: 's3',
      STRIPE_PUBLISHABLE_KEY: 'pk_test',
    })
    expect(directive(policyOf(all!), 'frame-src')).toContain(
      'https://challenges.cloudflare.com',
    )
    expect(directive(policyOf(all!), 'script-src')).toContain(
      'https://maps.googleapis.com',
    )
    expect(directive(policyOf(all!), 'worker-src')).toBe(
      "worker-src 'self' blob:",
    )
    expect(policyOf(all!)).not.toContain('stripe')
    expect(directive(policyOf(staff!), 'script-src')).toContain(
      'https://js.stripe.com',
    )
    expect(directive(policyOf(staff!), 'connect-src')).toContain(
      'https://*.account.r2.example',
    )
    expect(policyOf(staff!)).not.toContain('challenges.cloudflare.com')
  })

  it('reads the storage provider as the storage settings do', () => {
    for (const provider of ['S3', ' s3 ']) {
      const [, panel] = rules({
        S3_ENDPOINT: 'https://account.r2.example',
        STORAGE_PROVIDER: provider,
      })
      expect(directive(policyOf(panel!), 'connect-src')).toContain(
        'https://*.account.r2.example',
      )
    }
  })
})

import { describe, expect, it } from 'vitest'

import { describePlatform } from '../src/env'
import { getServerUrlFrom, getServerUrlSource } from '../src/env/get-server-url'

describe('the site’s origin outside a preview', () => {
  it('is the configured address before Vercel’s production address', () => {
    const env = {
      NEXT_PUBLIC_SERVER_URL: 'https://www.example.org',
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
    }
    expect(getServerUrlSource(env)).toEqual({
      envVar: 'NEXT_PUBLIC_SERVER_URL',
      url: 'https://www.example.org',
    })
  })

  it('is Vercel’s production address where none is configured', () => {
    expect(
      getServerUrlFrom({
        VERCEL_ENV: 'production',
        VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
      }),
    ).toBe('https://example.vercel.app')
  })

  it('is Vercel’s production address where the configured one is refused, and says so', () => {
    expect(
      getServerUrlSource({
        NEXT_PUBLIC_SERVER_URL: 'www.example.org',
        VERCEL_ENV: 'production',
        VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
      }),
    ).toEqual({
      envVar: 'VERCEL_PROJECT_PRODUCTION_URL',
      refused: 'www.example.org',
      url: 'https://example.vercel.app',
    })
  })

  it('is refused in Vercel production where the configured one is localhost', () => {
    const env = {
      NEXT_PUBLIC_SERVER_URL: 'http://localhost:3000',
      VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
    }
    expect(() =>
      getServerUrlFrom({ ...env, VERCEL_ENV: 'production' }),
    ).toThrow(
      'NEXT_PUBLIC_SERVER_URL is "http://localhost:3000" in a Vercel production deployment.',
    )
    // A production build on a developer's machine, as for the browser tests.
    expect(getServerUrlFrom(env)).toBe('http://localhost:3000')
  })

  it('is a preview’s own address where one is configured too', () => {
    expect(
      getServerUrlSource({
        NEXT_PUBLIC_SERVER_URL: 'https://www.example.org',
        VERCEL_ENV: 'preview',
        VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
        VERCEL_URL: 'example-abc123.vercel.app',
      }),
    ).toEqual({
      envVar: 'VERCEL_URL',
      url: 'https://example-abc123.vercel.app',
    })
  })

  it('has the boot report name a refused value beside Vercel’s address', () => {
    const { entries, warnings } = describePlatform({
      NEXT_PUBLIC_SERVER_URL: 'www.example.org',
      VERCEL_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
    })
    expect(entries.find(({ name }) => name === 'server URL')).toMatchObject({
      envVar: 'VERCEL_PROJECT_PRODUCTION_URL',
      value: 'https://example.vercel.app',
    })
    const warned = warnings.filter(
      ({ envVar }) => envVar === 'NEXT_PUBLIC_SERVER_URL',
    )
    expect(warned).toHaveLength(1)
    expect(warned[0]!.message).toContain('"www.example.org"')
    expect(warned[0]!.message).toContain('https://example.vercel.app')
  })
})

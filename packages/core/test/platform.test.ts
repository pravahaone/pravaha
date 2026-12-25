import { afterEach, describe, expect, it } from 'vitest'

import type { Config } from 'payload'

import {
  createTestAccessRegistry,
  createTestRequest,
} from '../src/access/testing'
import {
  getAbsoluteUrl,
  getBootstrapAdminEmails,
  getCronSecret,
  describePlatform,
  formatPanelUrl,
  getPayloadServerUrl,
  getSiteOrigins,
  getSiteUrl,
  shouldRefuseSearchEngines,
} from '../src/env'
import { canRunJobs } from '../src/jobs/jobs'
import { requirePravahaRegistry, registerDescribers } from '../src/plugin'
import { createRegistry } from '../src/plugin/registry'

const access = createTestAccessRegistry()

const original = { ...process.env }
afterEach(() => {
  process.env = { ...original }
})

describe('platform environment', () => {
  it('parses bootstrap admin emails as a trimmed, lower-cased list', () => {
    process.env.BOOTSTRAP_ADMIN_EMAILS =
      ' Owner@Example.org, ,second@example.org'
    expect(getBootstrapAdminEmails()).toEqual([
      'owner@example.org',
      'second@example.org',
    ])
    delete process.env.BOOTSTRAP_ADMIN_EMAILS
    expect(getBootstrapAdminEmails()).toEqual([])
  })

  it('reports the cron secret as present or absent, never its value', () => {
    process.env.CRON_SECRET = 'hunter2'
    const domain = describePlatform(process.env)
    const entry = domain.entries.find(
      (candidate) => candidate.name === 'cron secret',
    )!
    expect(entry.value).toBe('(set)')
    expect(JSON.stringify(domain)).not.toContain('hunter2')
    expect(getCronSecret()).toBe('hunter2')
  })

  it('warns of a server URL that is not a web address', () => {
    const warnings = describePlatform({
      NEXT_PUBLIC_SERVER_URL: 'example.com',
    }).warnings.filter(({ envVar }) => envVar === 'NEXT_PUBLIC_SERVER_URL')
    expect(warnings).toHaveLength(1)
    expect(warnings[0]!.message).toContain('"example.com"')
  })

  it('warns when the cron secret is shorter than 32 characters', () => {
    const warned = () =>
      describePlatform(process.env).warnings.some(
        ({ envVar }) => envVar === 'CRON_SECRET',
      )
    process.env.CRON_SECRET = 'cron'
    expect(warned()).toBe(true)
    process.env.CRON_SECRET = 'a'.repeat(32)
    expect(warned()).toBe(false)
  })

  it('warns a production build with no cron secret of what stops', () => {
    delete process.env.CRON_SECRET
    const warning = (env: Record<string, string>) =>
      describePlatform(env).warnings.find(
        ({ envVar }) => envVar === 'CRON_SECRET',
      )
    expect(warning({ NODE_ENV: 'development' })).toBeUndefined()
    expect(warning({ NODE_ENV: 'production' })?.message).toMatch(
      /captured.*scheduled publishing/s,
    )
  })
})

describe('search engines', () => {
  it.each([
    [{}, false],
    [{ REFUSE_SEARCH_ENGINES: 'true' }, true],
    [{ REFUSE_SEARCH_ENGINES: 'ture' }, false],
    [{ VERCEL_ENV: 'production' }, false],
    // A preview is not the public site, unless the setting says it is.
    [{ VERCEL_ENV: 'preview' }, true],
    [{ REFUSE_SEARCH_ENGINES: 'false', VERCEL_ENV: 'preview' }, false],
  ])('for %j are refused: %s', (env, refused) => {
    expect(shouldRefuseSearchEngines(env)).toBe(refused)
    expect(
      describePlatform(env).entries.find(
        (entry) => entry.name === 'search engines',
      )?.value,
    ).toMatch(refused ? /^refused/ : /^welcome/)
  })

  it('are reported welcome, with a warning, for a value that cannot be read', () => {
    const { entries, warnings } = describePlatform({
      REFUSE_SEARCH_ENGINES: 'ture',
    })
    expect(
      entries.find((entry) => entry.name === 'search engines'),
    ).toMatchObject({ source: 'invalid' })
    expect(warnings.map((warning) => warning.envVar)).toContain(
      'REFUSE_SEARCH_ENGINES',
    )
  })
})

describe('the database bounds', () => {
  it('reads the two waits, and reports a value it cannot use as ignored', () => {
    const entries = describePlatform({
      DATABASE_IDLE_TRANSACTION_TIMEOUT_MS: '30000',
      DATABASE_POOL_TIMEOUT_MS: '5s',
    }).entries
    expect(
      entries.find((entry) => entry.name === 'idle transaction'),
    ).toMatchObject({ source: 'env', value: '30000 ms' })
    expect(
      entries.find((entry) => entry.name === 'connection wait'),
    ).toMatchObject({ source: 'invalid', value: '30000 ms' })
    expect(
      describePlatform({}).entries.find(
        (entry) => entry.name === 'idle transaction',
      )?.value,
    ).toBe('(no bound)')
  })
})

describe('the site’s origin', () => {
  it('is every address a preview answers at, and Payload is given none of them there', () => {
    const preview = {
      VERCEL_BRANCH_URL: 'example-git-branch.vercel.app',
      VERCEL_ENV: 'preview',
      VERCEL_PROJECT_PRODUCTION_URL: 'example.org',
      VERCEL_URL: 'example-abc123.vercel.app',
    }
    expect(getSiteOrigins(preview)).toEqual([
      'https://example-abc123.vercel.app',
      'https://example-git-branch.vercel.app',
    ])
    expect(getPayloadServerUrl(preview)).toBeUndefined()
    const production = { ...preview, VERCEL_ENV: 'production' }
    expect(getSiteOrigins(production)).toEqual(['https://example.org'])
    expect(getPayloadServerUrl(production)).toBe('https://example.org')
  })

  it('is the deployment’s own address for a link where Payload holds none', () => {
    const preview = {
      VERCEL_BRANCH_URL: 'example-git-branch.vercel.app',
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'example-abc123.vercel.app',
    }
    const held = { config: { serverURL: 'https://example.org' } }
    const none = { config: { serverURL: getPayloadServerUrl(preview) ?? '' } }
    expect(getSiteUrl(held, preview)).toBe('https://example.org')
    expect(getSiteUrl(none, preview)).toBe('https://example-abc123.vercel.app')
    expect(getAbsoluteUrl(none, '/api/media/file/a.png', preview)).toBe(
      'https://example-abc123.vercel.app/api/media/file/a.png',
    )
    expect(
      getAbsoluteUrl(none, 'https://assets.example.org/a.png', preview),
    ).toBe('https://assets.example.org/a.png')
  })

  it('warns when a production build would link to the local dev server', () => {
    const warned = (env: Record<string, string>) =>
      describePlatform(env).warnings.some(
        (warning) => warning.envVar === 'NEXT_PUBLIC_SERVER_URL',
      )
    expect(warned({ NODE_ENV: 'production' })).toBe(true)
    expect(warned({ NODE_ENV: 'development' })).toBe(false)
    expect(
      warned({
        NEXT_PUBLIC_SERVER_URL: 'http://localhost:3000',
        NODE_ENV: 'production',
      }),
    ).toBe(false)
  })

  it('reports where it came from', () => {
    const entry = describePlatform({
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'example-git-branch.vercel.app',
    }).entries.find((candidate) => candidate.name === 'server URL')!
    expect(entry).toMatchObject({
      envVar: 'VERCEL_URL',
      source: 'env',
      value: 'https://example-git-branch.vercel.app',
    })
  })

  it('links into the panel from what Payload holds', () => {
    const payload = {
      config: {
        routes: { admin: '/admin' },
        serverURL: 'https://example.org/',
      },
    }
    expect(formatPanelUrl(payload, '/collections/orders/1')).toBe(
      'https://example.org/admin/collections/orders/1',
    )
  })
})

describe('canRunJobs', () => {
  const request = (user: unknown, authorization?: string) =>
    ({
      req: {
        ...(createTestRequest(access, user) as object),
        headers: new Headers(authorization ? { authorization } : {}),
      },
    }) as never

  it('admits admins and the bearer of the cron secret only', () => {
    process.env.CRON_SECRET = 'token'
    expect(canRunJobs(request({ grants: [{ role: 'core:superuser' }] }))).toBe(
      true,
    )
    expect(canRunJobs(request({ grants: [] }))).toBe(false)
    expect(canRunJobs(request(null, 'Bearer token'))).toBe(true)
    expect(canRunJobs(request(null, 'Bearer other'))).toBe(false)
  })

  it('refuses every anonymous request when no secret is configured', () => {
    delete process.env.CRON_SECRET
    expect(canRunJobs(request(null, 'Bearer '))).toBe(false)
    expect(canRunJobs(request(null, 'Bearer undefined'))).toBe(false)
  })
})

describe('registry', () => {
  it('collects describers once pravaha() has created it', () => {
    const config = {} as Config
    expect(() => requirePravahaRegistry(config)).toThrow(
      /pravaha\(\) has not run/,
    )
    createRegistry(config, {
      site: { locales: [], defaultLocale: 'en', timezone: 'UTC' },
    } as never)
    const describe = () => ({
      domain: 'x',
      entries: [],
      knownEnvVars: [],
      warnings: [],
    })
    registerDescribers(config, describe)
    expect(requirePravahaRegistry(config).describers).toEqual([describe])
  })
})

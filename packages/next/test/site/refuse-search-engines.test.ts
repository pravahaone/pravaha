import type { Metadata } from 'next'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock('next/cache', () => ({
  unstable_cache: (read: () => unknown) => read,
}))
vi.mock('../../src/views/shared/site', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/views/shared/site')>()),
  getContentServer: () => ({
    generateMeta: async () => ({ title: 'Terms of use' }),
    getCachedGlobal: () => async () => null,
    getCachedLegalDocumentBySlug: () => async () => ({ id: 1 }),
    siteNameOf: async () => 'Example Organization',
    sitemap: async () => [{ url: 'https://example.org/en' }],
  }),
  loadPayload: async () => ({
    config: { serverURL: 'https://example.org' },
  }),
  loadPravahaConfig: async () => ({
    site: {
      crawlers: { refuseTraining: true },
      defaultLocale: 'en',
      locales: [{ code: 'en', label: 'English' }],
    },
  }),
  requireLocale: async () => 'en',
}))

const { createSitemapRoute } = await import('../../src/views/content/sitemap')
const { createRobotsRoute } =
  await import('../../src/views/site/metadata-routes')
const { generateSiteMetadata } =
  await import('../../src/views/site/site-layout')
const { getIndexedRobots } = await import('../../src/views/shared/robots')

const config = Promise.resolve({ serverURL: 'https://example.org' }) as never
const params = Promise.resolve({ locale: 'en' })
const getSiteRobots = async (): Promise<Metadata['robots']> =>
  (await generateSiteMetadata({ config, params })).robots

afterEach(() => vi.unstubAllEnvs())

describe('a site that refuses search engines', () => {
  it('disallows every path, names no sitemap and serves none', async () => {
    vi.stubEnv('REFUSE_SEARCH_ENGINES', 'true')
    expect(await createRobotsRoute(config)()).toEqual({
      rules: [{ disallow: '/', userAgent: '*' }],
    })
    await expect(createSitemapRoute(config)()).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    })
  })

  it('marks every page noindex, one that asks to be indexed too', async () => {
    vi.stubEnv('REFUSE_SEARCH_ENGINES', 'true')
    const refused = { follow: false, index: false }
    expect(await getSiteRobots()).toEqual(refused)
    expect(getIndexedRobots()).toEqual(refused)
  })
})

describe('a site with no such setting', () => {
  it('welcomes search engines and offers its sitemap', async () => {
    vi.stubEnv('REFUSE_SEARCH_ENGINES', undefined)
    vi.stubEnv('VERCEL_ENV', undefined)
    const robots = await createRobotsRoute(config)()
    expect(robots.rules).toContainEqual({ allow: '/', userAgent: '*' })
    expect(robots.sitemap).toBe('https://example.org/sitemap.xml')
    expect(await createSitemapRoute(config)()).toHaveLength(1)
    expect(await getSiteRobots()).toBeUndefined()
    expect(getIndexedRobots()).toEqual({ follow: true, index: true })
  })
})

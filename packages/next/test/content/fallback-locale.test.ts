import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sanitizeFallbackLocale } from 'payload'

/** The arguments of one Local API read, as a view passed them. */
type Read = { fallbackLocale?: string; locale?: string }

const state = vi.hoisted(() => ({
  find: [] as Record<string, unknown>[],
  findOne: [] as Record<string, unknown>[],
  page: null as null | Record<string, unknown>,
}))

vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: false }),
  headers: async () => new Headers(),
}))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  permanentRedirect: () => {
    throw new Error('NEXT_REDIRECT')
  },
}))
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({
    Redirects: () => null,
    siteNameOf: async () => 'Example Organization',
  }),
  requireLocale: async (_config: unknown, raw: string) => raw,
  generateLocaleParams: async () => [],
  loadPayload: async () => ({
    config: { custom: {}, serverURL: 'https://example.com' },
    find: async (args: Record<string, unknown>) => {
      state.find.push(args)
      return { docs: [], page: 1, totalDocs: 0, totalPages: 0 }
    },
    findOne: async (args: Record<string, unknown>) => {
      state.findOne.push(args)
      return state.page
    },
  }),
  // A read that named the site's default language as its fallback would
  // resolve to `en` below, whatever the app's localization says.
  loadPravahaConfig: async () => ({
    site: { defaultLocale: 'en', locales: [{ code: 'en' }] },
  }),
}))
vi.mock('@pravahaone/payload-content/registries', () => ({
  resolveReaderLinks: async (_reader: unknown, value: unknown) => value,
}))

const { getPageDocument } = await import('../../src/views/content/read')
const { SitePage } = await import('../../src/views/content/pages')
const { PostIndexPage, PostLinkPage } =
  await import('../../src/views/content/posts')

const config = {} as never
const params = <P>(value: P) => Promise.resolve(value)

// `es-MX` falls back to `es`; an app may also turn fallback off.
const locales = [
  { code: 'en' },
  { code: 'es' },
  { code: 'es-MX', fallbackLocale: 'es' },
]
const localization = (fallback: boolean) => ({
  defaultLocale: 'en',
  fallback,
  localeCodes: locales.map(({ code }) => code),
  locales,
})

/** Checks that Payload, not the read, decides the fallback of `read`. */
const expectAppFallback = (read: Read | undefined) => {
  expect(read?.locale).toBe('es-MX')
  // What Payload's Local API makes of the read's arguments.
  const resolved = (fallback: boolean) =>
    sanitizeFallbackLocale({
      // Passed on as it is, `undefined` included, as the Local API does.
      fallbackLocale: read?.fallbackLocale as never,
      locale: read!.locale!,
      localization: localization(fallback) as never,
    })
  expect(resolved(true)).toBe('es')
  expect(resolved(false)).toBe(false)
}

beforeEach(() => {
  state.find = []
  state.findOne = []
  state.page = null
})

describe('a public page read', () => {
  it('reads a page’s document in the language the app falls back to', async () => {
    await getPageDocument(config, 'pages', {}, 'es-MX')
    expect(state.findOne).toHaveLength(1)
    expectAppFallback(state.findOne[0])
  })

  it('reads a nested page’s trail in the language the app falls back to', async () => {
    state.page = { id: 1, path: 'about/team', title: 'Team' }
    await SitePage({ config, params: params({ locale: 'es-MX' }) })
    expect(state.find).toHaveLength(1)
    expectAppFallback(state.find[0])
  })

  it('reads a section of posts in the language the app falls back to', async () => {
    await PostIndexPage({ config, params: params({ locale: 'es-MX' }) })
    expect(state.find).toHaveLength(1)
    expectAppFallback(state.find[0])
  })

  it('reads a post an older link names in the language the app falls back to', async () => {
    await PostLinkPage({
      config,
      params: params({ locale: 'es-MX', slug: 'summer-fair' }),
    })
    expect(state.findOne).toHaveLength(1)
    expectAppFallback(state.findOne[0])
  })
})

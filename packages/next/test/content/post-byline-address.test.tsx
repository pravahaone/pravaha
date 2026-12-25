import type { ReactElement, ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineRenderers } from '../../src/content/renderers'

const byline = vi.hoisted(() => ({ href: '/en/people/ana-ortiz' }))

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
    getCachedGlobal: () => async () => ({ siteName: 'Example Organization' }),
    siteNameOf: async () => 'Example Organization',
  }),
  requireLocale: async (_config: unknown, raw: string) => raw,
  generateLocaleParams: async () => [],
  // On a preview that answers at two addresses the platform gives Payload
  // no address (`getPayloadServerUrl`), so `serverURL` is empty.
  loadPayload: async () => ({
    config: { custom: {}, serverURL: '' },
    find: async () => ({ docs: [], page: 1, totalDocs: 0, totalPages: 0 }),
    findOne: async () => ({
      byline: [{ id: 1, name: 'Ana Ortiz', slug: 'ana-ortiz' }],
      id: 7,
      slug: 'spring-fair',
      title: 'Spring fair',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }),
  }),
  loadPravahaConfig: async () => ({
    site: { defaultLocale: 'en', locales: [{ code: 'en' }] },
  }),
}))
vi.mock('@pravahaone/payload-content/registries', () => ({
  resolveReaderLinks: async (_reader: unknown, value: unknown) => value,
}))
vi.mock('@pravahaone/payload-content/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getBiographyHref: () => byline.href,
  getPostKinds: () => [{ segment: 'news', value: 'news' }],
}))

const { PostPage } = await import('../../src/views/content/posts')

/** Returns the first element of a tree whose type is `type`. */
const findElement = (
  node: ReactNode,
  type: ReactElement['type'],
): ReactElement | null => {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child as ReactNode, type)
      if (found) return found
    }
    return null
  }
  const element = node as ReactElement<{ children?: ReactNode }>
  if (element.type === type) return element
  return findElement(element.props?.children, type)
}

afterEach(() => {
  byline.href = '/en/people/ana-ortiz'
  vi.unstubAllEnvs()
})

describe('a post whose byline names a biography', () => {
  it('opens on a preview, where Payload has no address, and links the author there', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_URL', 'example-abc123.vercel.app')
    vi.stubEnv('VERCEL_BRANCH_URL', 'example-git-branch.vercel.app')

    const page = await PostPage({
      config: {} as never,
      kind: 'news',
      params: Promise.resolve({ locale: 'en', slug: 'spring-fair' }),
    })

    const script = findElement(page, 'script') as ReactElement<{
      dangerouslySetInnerHTML: { __html: string }
    }> | null
    const article = JSON.parse(script!.props.dangerouslySetInnerHTML.__html)
    expect(article.author).toEqual([
      expect.objectContaining({
        name: 'Ana Ortiz',
        url: 'https://example-abc123.vercel.app/en/people/ana-ortiz',
      }),
    ])
  })

  it('opens where an author’s link is no address, and names the author without one', async () => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://example.org')
    byline.href = 'http://'
    const page = await PostPage({
      config: {} as never,
      kind: 'news',
      params: Promise.resolve({ locale: 'en', slug: 'spring-fair' }),
    })
    const script = findElement(page, 'script') as ReactElement<{
      dangerouslySetInnerHTML: { __html: string }
    }> | null
    const { author } = JSON.parse(script!.props.dangerouslySetInnerHTML.__html)
    expect(author).toHaveLength(1)
    expect(author[0]).toMatchObject({ name: 'Ana Ortiz' })
    expect(author[0]).not.toHaveProperty('url')
  })

  it('hands a site’s own post hero the byline, each name with its page', async () => {
    const Own = () => null
    const page = await PostPage({
      config: {} as never,
      kind: 'news',
      params: Promise.resolve({ locale: 'en', slug: 'spring-fair' }),
      sections: defineRenderers({ postHero: Own }),
    })

    const hero = findElement(page, Own) as ReactElement<{
      byline?: unknown
    }> | null
    expect(hero?.props.byline).toEqual([
      { href: '/en/people/ana-ortiz', name: 'Ana Ortiz' },
    ])
  })
})

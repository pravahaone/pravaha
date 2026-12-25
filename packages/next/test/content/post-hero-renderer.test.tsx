import { isValidElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { defineRenderers } from '../../src/content/renderers'

/**
 * A site's own head for a post: the post view draws it in place of this
 * module's.
 */

const post = { id: 3, kind: 'news', slug: 'open-day', title: 'Open day' }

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
vi.mock('@pravahaone/payload-content', () => ({
  getContentSlugMap: () => ({ posts: 'posts' }),
}))
vi.mock('@pravahaone/payload-content/server', () => ({
  getPostKinds: () => [{ segment: 'news', value: 'news' }],
}))
vi.mock('@pravahaone/payload-content/registries', () => ({
  resolveReaderLinks: async (_reader: unknown, value: unknown) => value,
}))
vi.mock('../../src/views/content/read', () => ({
  getPageDocument: async () => post,
  getPublishedSlugs: async () => [],
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({
    getCachedGlobal: () => async () => null,
    Redirects: () => null,
  }),
  requireLocale: async (_config: unknown, raw: string) => raw,
  generateLocaleParams: async () => [],
  loadPayload: async () => ({
    config: { custom: {}, serverURL: 'https://example.com' },
  }),
}))

const { PostHero } = await import('../../src/content/heros/post-hero')
const { PostPage } = await import('../../src/views/content/posts')

/** Returns every element of a tree whose type is `type`. */
const elementsOf = (node: ReactNode, type: unknown): unknown[] => {
  if (Array.isArray(node)) {
    return (node as ReactNode[]).flatMap((child) => elementsOf(child, type))
  }
  if (!isValidElement(node)) return []
  const { children } = node.props as { children?: ReactNode }
  return [
    ...(node.type === type ? [node.props] : []),
    ...elementsOf(children, type),
  ]
}

const view = (sections?: ReturnType<typeof defineRenderers>) =>
  PostPage({
    config: {} as never,
    kind: 'news',
    params: Promise.resolve({ locale: 'en', slug: 'open-day' }),
    sections,
  })

describe('a post’s head', () => {
  it('is this module’s own where the site names none', async () => {
    expect(elementsOf(await view(), PostHero)).toHaveLength(1)
  })

  it('is the site’s where it names one, handed the post and the language', async () => {
    const Own = () => null
    const tree = await view(defineRenderers({ postHero: Own } as never))
    expect(elementsOf(tree, PostHero)).toHaveLength(0)
    expect(elementsOf(tree, Own)).toEqual([
      expect.objectContaining({ locale: 'en', post }),
    ])
  })
})

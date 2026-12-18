import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { Page } from '@pravahaone/payload-content/types'

import { defineRenderers, type HeroRenderer } from '../../src/content/renderers'

/**
 * A site's hero renderer, drawn on a page the site's view loaded: it is
 * handed the page as well as the hero's fields.
 */

const state = vi.hoisted(() => ({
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
    find: async () => ({ docs: [], page: 1, totalDocs: 0, totalPages: 0 }),
    findOne: async () => state.page,
  }),
  loadPravahaConfig: async () => ({
    site: { defaultLocale: 'en', locales: [{ code: 'en' }] },
  }),
}))
vi.mock('@pravahaone/payload-content/registries', () => ({
  resolveReaderLinks: async (_reader: unknown, value: unknown) => value,
}))

const { SitePage } = await import('../../src/views/content/pages')

/** Returns the element of the view's tree that draws the hero. */
const heroOf = (node: ReactNode): ReactElement | undefined => {
  if (Array.isArray(node)) {
    for (const child of node as ReactNode[]) {
      const found = heroOf(child)
      if (found) return found
    }
    return undefined
  }
  if (!isValidElement(node)) return undefined
  const props = node.props as {
    children?: ReactNode
    registry?: unknown
    type?: string
  }
  if (props.registry && props.type) return node
  return heroOf(props.children)
}

const draw = async (registry: ReturnType<typeof defineRenderers>) => {
  const view = await SitePage({
    config: {} as never,
    params: Promise.resolve({ locale: 'en', slug: ['about'] }),
    sections: registry,
  })
  const hero = heroOf(view)
  expect(hero, 'the hero in the view').toBeDefined()
  return renderToStaticMarkup(hero!)
}

describe('a hero renderer a site names', () => {
  it('is handed the page, and can show its title', async () => {
    state.page = {
      hero: { type: 'lowImpact' },
      id: 7,
      path: 'about',
      title: 'About us',
    }
    const Titled: HeroRenderer = ({ page, type }) => (
      <header data-hero={type}>{page?.title}</header>
    )

    expect(await draw(defineRenderers({ heros: { lowImpact: Titled } }))).toBe(
      '<header data-hero="lowImpact">About us</header>',
    )
  })

  it('may still take the hero’s fields alone', async () => {
    state.page = {
      hero: { type: 'mediumImpact' },
      id: 8,
      path: 'about',
      title: 'About us',
    }
    // Written for the hero's fields only, as before the page was handed on;
    // `heros` takes it as it is.
    const OwnFields = ({ type }: Page['hero']) => (
      <header data-hero={type}>own</header>
    )

    expect(
      await draw(defineRenderers({ heros: { mediumImpact: OwnFields } })),
    ).toBe('<header data-hero="mediumImpact">own</header>')
  })
})

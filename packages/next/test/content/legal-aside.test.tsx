import { isValidElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { LegalDocument } from '@pravahaone/payload-content/types'

import { defineRenderers } from '../../src/content/renderers'

/** A site's own part beside the text of a legal document. */

const heading = (text: string) => ({
  children: [{ text, type: 'text' }],
  tag: 'h2',
  type: 'heading',
})
const terms = {
  body: { root: { children: [heading('Fees'), heading('Fees')] } },
  slug: 'terms',
  title: 'Terms',
  version: '2',
}

vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: false }),
}))
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock('@pravahaone/payload-content', () => ({
  getContentSlugMap: () => ({ legalDocuments: 'legal-documents' }),
}))
vi.mock('../../src/views/content/read', () => ({
  getPageDocument: async () => terms,
  getPublishedSlugs: async () => [],
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({}),
  getPageFormatter: async () => ({}),
  requireLocale: async (_config: unknown, raw: string) => raw,
  generateLocaleParams: async () => [],
  loadPayload: async () => ({}),
}))

const { LegalPage } = await import('../../src/views/content/legal')

/** Returns the props of every element of a tree whose type is `type`. */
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
  LegalPage({
    config: {} as never,
    params: Promise.resolve({ locale: 'en', slug: 'terms' }),
    sections,
  })

describe('beside a legal document’s text', () => {
  it('is nothing where the site names no part', async () => {
    expect(elementsOf(await view(), 'aside')).toEqual([])
  })

  it('is the site’s part, handed the document with its headings’ anchors', async () => {
    const Contents = (_props: { document: LegalDocument; locale: string }) =>
      null
    const tree = await view(defineRenderers({ legalAside: Contents }))
    expect(elementsOf(tree, 'aside')).toHaveLength(1)
    expect(elementsOf(tree, Contents)).toEqual([
      {
        document: expect.objectContaining({
          body: {
            root: {
              children: [
                expect.objectContaining({ anchor: 'fees' }),
                expect.objectContaining({ anchor: 'fees-2' }),
              ],
            },
          },
          title: 'Terms',
        }),
        locale: 'en',
      },
    ])
  })
})

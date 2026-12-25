import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** A biography's page and metadata, from the document its view reads. */

const read = vi.hoisted(() => ({
  biography: null as null | Record<string, unknown>,
  generateMeta: vi.fn<(args: Record<string, unknown>) => Promise<unknown>>(),
}))
const Redirects = vi.hoisted(() => () => null)

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
vi.mock('../../src/views/content/read', () => ({
  getPageDocument: async () => read.biography,
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({ generateMeta: read.generateMeta, Redirects }),
  loadPayload: async () => ({
    config: { custom: {}, serverURL: 'https://example.org' },
  }),
  requireLocale: async (_config: unknown, raw: string) => raw,
}))
vi.mock('@pravahaone/payload-content/server', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getBiographyHref: () => '/en/people/ana-ortiz',
}))

const { BiographyPage, generateBiographyMetadata } =
  await import('../../src/views/content/biographies')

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

const args = () => ({
  // A config of its own for each call: the read is cached by it.
  config: Promise.resolve({}) as never,
  params: Promise.resolve({ locale: 'en', slug: 'ana-ortiz' }),
})

const getPerson = async () => {
  const script = findElement(
    await BiographyPage(args()),
    'script',
  ) as ReactElement<{ dangerouslySetInnerHTML: { __html: string } }>
  return JSON.parse(script.props.dangerouslySetInnerHTML.__html)
}

describe('a biography’s page', () => {
  beforeEach(() => {
    read.generateMeta.mockReset().mockResolvedValue({})
    read.biography = { id: 3, name: 'Ana Ortiz', slug: 'ana-ortiz' }
  })

  it.each([
    ['year', '1857'],
    ['month', '1857-01'],
    ['day', '1857-01-01'],
  ])(
    'tells search engines a date known to the %s as far as it is known',
    async (precision, date) => {
      const dated = { date: '1857-01-01T12:00:00.000Z', precision }
      read.biography = { ...read.biography, born: dated, died: dated }
      expect(await getPerson()).toMatchObject({
        birthDate: date,
        deathDate: date,
      })
    },
  )

  it('follows a redirect rule from its address, as a page and a post do', async () => {
    const redirects = findElement(await BiographyPage(args()), Redirects)
    expect(redirects?.props).toMatchObject({
      disableNotFound: true,
      locale: 'en',
      url: '/en/people/ana-ortiz',
    })
  })

  it('hands its metadata the document, whose id and languages name its other addresses', async () => {
    read.biography = {
      ...read.biography,
      biography: 'A teacher.',
      sourceUpdatedAt: '2026-12-01T00:00:00.000Z',
    }
    await generateBiographyMetadata(args())
    expect(read.generateMeta.mock.calls[0]![0]).toMatchObject({
      doc: {
        id: 3,
        meta: { description: 'A teacher.', title: 'Ana Ortiz' },
        slug: 'ana-ortiz',
        sourceUpdatedAt: '2026-12-01T00:00:00.000Z',
      },
    })
  })
})

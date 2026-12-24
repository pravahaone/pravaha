import { beforeEach, describe, expect, it, vi } from 'vitest'

import { generateSiteMetadata } from '../../src/views/site/site-layout'

/** What `generateMeta` returns for no document: the site's own card. */
const image = {
  alt: 'The hall at dusk',
  height: 630,
  url: 'https://example.org/media/hall-1200x630.jpg',
  width: 1200,
}
const generateMeta = vi.hoisted(() =>
  vi.fn<(args: { doc: unknown; locale: string }) => Promise<unknown>>(),
)

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({
    generateMeta,
    getCachedGlobal: () => async () => ({ siteName: 'Example Organization' }),
    siteNameOf: async () => 'Example Organization',
  }),
  loadPayload: async () => ({ config: { serverURL: 'https://example.org' } }),
  requireLocale: async () => 'en',
}))

const getOpenGraph = async () =>
  (
    await generateSiteMetadata({
      config: Promise.resolve({}) as never,
      params: Promise.resolve({ locale: 'en' }),
    })
  ).openGraph

describe('the metadata a page that is no document starts from', () => {
  beforeEach(() => {
    generateMeta.mockResolvedValue({
      description: 'A tagline',
      openGraph: { images: [image], title: 'Example Organization' },
      title: 'Example Organization',
    })
  })

  it('names the site’s share image, with its size and alt text', async () => {
    expect(await getOpenGraph()).toMatchObject({
      images: [image],
      siteName: 'Example Organization',
    })
    expect(generateMeta).toHaveBeenCalledWith({ doc: null, locale: 'en' })
  })

  it('leaves the page’s own title and description to Next', async () => {
    const openGraph = await getOpenGraph()

    expect(openGraph).not.toHaveProperty('title')
    expect(openGraph).not.toHaveProperty('description')
  })

  it('names no image where the site has none', async () => {
    generateMeta.mockResolvedValue({ openGraph: {} })

    expect((await getOpenGraph())?.images).toBeUndefined()
  })
})

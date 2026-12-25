import { beforeEach, describe, expect, it, vi } from 'vitest'

/** The picture a product's page is shared with, from its gallery. */

const read = vi.hoisted(() => ({
  generateMeta: vi.fn<(args: { doc: unknown }) => Promise<unknown>>(),
  product: {} as Record<string, unknown>,
}))

vi.mock('../../src/views/shared/site', () => ({
  bindModuleServer: () => ({ getProductBySlug: async () => read.product }),
  createMetadataGenerator: () => async () => ({}),
  getContentServer: () => ({ generateMeta: read.generateMeta }),
  loadPayload: async () => ({ config: { custom: {} } }),
  requireLocale: async () => 'en',
}))

const { generateProductMetadata } = await import('../../src/views/store/store')

const picture = { id: 1, mimeType: 'image/jpeg', url: '/media/mug.jpg' }
const other = { id: 2, mimeType: 'image/png', url: '/media/mug-back.png' }
const video = { id: 3, mimeType: 'video/mp4', url: '/media/mug.mp4' }

const getCover = async (images: unknown) => {
  read.product = { id: 9, images, slug: 'mug', title: 'Mug' }
  await generateProductMetadata({
    config: Promise.resolve({}) as never,
    params: Promise.resolve({ locale: 'en', slug: 'mug' }),
  })
  return (read.generateMeta.mock.calls.at(-1)![0].doc as { cover?: unknown })
    .cover
}

describe('the picture a product is shared with', () => {
  beforeEach(() => {
    read.generateMeta.mockResolvedValue({})
  })

  it('is the gallery’s primary one, else the first', async () => {
    expect(
      await getCover([
        { isPrimary: false, media: picture },
        { isPrimary: true, media: other },
      ]),
    ).toEqual(other)
    expect(await getCover([{ media: picture }, { media: other }])).toEqual(
      picture,
    )
  })

  it('is no video: the first picture stands in', async () => {
    expect(
      await getCover([
        { isPrimary: true, media: video },
        { isPrimary: false, media: other },
      ]),
    ).toEqual(other)
  })

  it('is left to the site where the gallery holds none', async () => {
    for (const images of [
      undefined,
      null,
      [],
      [{ media: 4 }],
      [{ media: video }],
    ]) {
      expect(await getCover(images)).toBeUndefined()
    }
  })
})

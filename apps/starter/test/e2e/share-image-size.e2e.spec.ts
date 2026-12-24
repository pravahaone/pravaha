import sharp from 'sharp'

import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

const ALT = 'The hall at dusk'

/**
 * A shared image comes with its measures and its alt text: `og:image:width`,
 * `og:image:height` and `og:image:alt` in the rendered `<head>`, for a
 * document's own meta image.
 */
test.describe('the size and alt text of a shared image', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  const tags = async (page: import('@playwright/test').Page) => {
    const content = (property: string) =>
      page
        .locator(`meta[property="${property}"]`)
        .first()
        .getAttribute('content')
    return {
      alt: await content('og:image:alt'),
      height: await content('og:image:height'),
      width: await content('og:image:width'),
    }
  }

  test('are those of the meta image’s `og` size, with the image’s alt text', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 1200, width: 1600 },
    })
      .jpeg()
      .toBuffer()
    const image = await payload.create({
      collection: 'media',
      data: { alt: ALT },
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('hall')}.jpg`,
        size: bytes.byteLength,
      },
      overrideAccess: true,
    })
    fixtures.track('media', image.id)
    const slug = uniqueSlug('sized-page')
    const doc = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'content', columns: [] }],
        meta: { image: image.id },
        slug,
        title: `Sized ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', doc.id)

    await page.goto(`/en/${slug}`)

    // The media library cuts an `og` size of 1200 by 630 from every image.
    expect(await tags(page)).toEqual({ alt: ALT, height: '630', width: '1200' })
  })
})

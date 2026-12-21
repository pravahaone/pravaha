import sharp from 'sharp'

import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

const PHONE = { height: 844, width: 390 }
const ALT = 'The group at the gate'
const CAPTION = 'All of us, at the gate.'

/**
 * A photograph an editor sets inside an article's text keeps its shape on a
 * phone, and its caption is shown under it. The media library also stores a
 * square cut of every picture, which is for cards and never for a text.
 */
test.describe('a picture set in the text of an article', () => {
  const fixtures = new Fixtures()
  let post: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 683, width: 1024 },
    })
      .jpeg()
      .toBuffer()
    const picture = await payload.create({
      collection: 'media',
      data: { alt: ALT, caption: richText(CAPTION) } as never,
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('text-picture')}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    fixtures.track('media', picture.id)

    const content = richText<{ root: { children: unknown[] } }>(
      'Before the picture.',
    )
    content.root.children.push({
      fields: null,
      format: '',
      id: 'picture-in-the-text',
      relationTo: 'media',
      type: 'upload',
      value: picture.id,
      version: 3,
    })
    const slug = uniqueSlug('text-picture')
    const written = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content,
        kind: 'article',
        slug,
        title: `A picture in the text ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('posts', written.id)
    post = `/en/articles/${slug}`
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('keeps its shape on a phone, with its caption under it', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await page.goto(post)

    const picture = page.getByRole('img', { name: ALT })
    await expect(picture).toBeVisible()
    const drawn = await picture.evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      return {
        shape: img.naturalWidth / img.naturalHeight,
        src: img.currentSrc,
      }
    })
    expect(drawn.src).not.toContain('500x500')
    expect(drawn.shape).toBeCloseTo(1024 / 683, 1)
    await expect(
      page.locator('figure', { has: picture }).getByText(CAPTION),
    ).toBeVisible()
  })
})

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A page whose hero is a video and that has no meta image shares the
 * video's poster as its `og:image`. Read from the rendered `<head>`, which
 * is what a chat client receives.
 */
test.describe('the share image of a page with a hero video', () => {
  const fixtures = new Fixtures()
  const here = dirname(fileURLToPath(import.meta.url))
  const poster = `${uniqueSlug('poster')}.jpg`
  let slug = ''

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const upload = async (name: string, mimetype: string, data: Buffer) => {
      const doc = await payload.create({
        collection: 'media',
        data: { alt: 'A still blue field' },
        file: { data, mimetype, name, size: data.byteLength },
        overrideAccess: true,
      })
      fixtures.track('media', doc.id)
      return doc.id
    }
    const video = await upload(
      `${uniqueSlug('hero')}.mp4`,
      'video/mp4',
      readFileSync(resolve(here, 'fixtures/hero.mp4')),
    )
    const posterImage = await upload(
      poster,
      'image/jpeg',
      await sharp({
        create: {
          background: '#3a6ea5',
          channels: 3,
          height: 630,
          width: 1200,
        },
      })
        .jpeg()
        .toBuffer(),
    )
    slug = uniqueSlug('video-hero-shared')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { media: video, posterImage, type: 'highImpact' },
        layout: [{ blockType: 'content', columns: [] }],
        slug,
        title: `Video hero ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('is the video’s poster', async ({ page }) => {
    await page.goto(`/en/${slug}`)

    const image = await page
      .locator('meta[property="og:image"]')
      .first()
      .getAttribute('content')
    // The upload's `og` size keeps the file's name and adds its measures.
    expect(image).toContain(poster.replace('.jpg', ''))
  })
})

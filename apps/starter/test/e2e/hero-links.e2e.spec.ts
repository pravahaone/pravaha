import sharp from 'sharp'

import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

// The width WCAG's reflow criterion (1.4.10) asks a page to fit.
const PHONE = { height: 640, width: 320 }
const LABELS = ['Planifique su visita', 'Conozca nuestra historia']

/**
 * A hero's links wrap onto a second row where one row is wider than the
 * screen: two ordinary labels in a longer language must not push the page
 * sideways on a small phone.
 */
test.describe('a hero’s links on a small phone', () => {
  const fixtures = new Fixtures()
  const paths: Record<string, string> = {}

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const bytes = await sharp({
      create: { background: '#3a6ea5', channels: 3, height: 900, width: 1600 },
    })
      .jpeg()
      .toBuffer()
    const picture = await payload.create({
      collection: 'media',
      data: { alt: 'A hero picture' },
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('hero-links')}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    fixtures.track('media', picture.id)

    for (const type of ['highImpact', 'mediumImpact']) {
      const slug = uniqueSlug('hero-links')
      const page = await payload.create({
        collection: 'pages',
        data: {
          _status: 'published',
          hero: {
            links: LABELS.map((label, index) => ({
              link: {
                appearance: index === 0 ? 'default' : 'outline',
                label,
                type: 'custom',
                url: '/en',
              },
            })),
            media: picture.id,
            type,
          },
          layout: [{ blockType: 'content', columns: [] }],
          slug,
          title: `Hero links ${slug}`,
        } as never,
        draft: false,
        overrideAccess: true,
      })
      fixtures.track('pages', page.id)
      paths[type] = `/en/${slug}`
    }
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  for (const type of ['highImpact', 'mediumImpact']) {
    test(`a ${type} hero keeps both links on the screen`, async ({ page }) => {
      await page.setViewportSize(PHONE)
      await page.goto(paths[type]!)

      for (const label of LABELS) {
        const link = page.getByRole('link', { name: label })
        await expect(link).toBeVisible()
        const box = await link.boundingBox()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE.width)
      }
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBe(0)
    })
  }
})

import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The kind of thing a shared link says it is, in the rendered `<head>`: a
 * post is an Open Graph `article`, with the time it was published and the
 * time it last changed, and a page is a `website`.
 */
test.describe('the kind of thing shared', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  const content = (page: import('@playwright/test').Page, property: string) =>
    page.locator(`meta[property="${property}"]`).first().getAttribute('content')

  test('is an article for a post, with its dates', async ({ page }) => {
    const doc = await fixtures.post({ bodyText: 'article kind fixture' })

    await page.goto(`/en/posts/${doc.slug}`)

    expect(await content(page, 'og:type')).toBe('article')
    expect(await content(page, 'article:published_time')).toBe(doc.publishedAt)
    expect(await content(page, 'article:modified_time')).toBe(doc.updatedAt)
  })

  test('is a website for a page', async ({ page }) => {
    const doc = await fixtures.page({ bodyText: 'website kind fixture' })

    await page.goto(`/en/${doc.slug}`)

    expect(await content(page, 'og:type')).toBe('website')
    await expect(
      page.locator('meta[property="article:published_time"]'),
    ).toHaveCount(0)
  })
})

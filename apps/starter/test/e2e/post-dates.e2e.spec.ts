import type { Payload } from 'payload'

import { getPayloadClient, richText, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A post's date is a moment, printed on the site's clock (the starter's is
 * New York's), wherever the server runs: an evening post there is that
 * day's, not the next day's, as UTC would have it.
 */
test.describe("a post's date", () => {
  let payload: Payload
  const made: { collection: 'pages' | 'posts'; id: number | string }[] = []

  test.afterAll(async () => {
    for (const { collection, id } of made.reverse()) {
      await payload
        ?.delete({ collection, id, overrideAccess: true })
        .catch(() => undefined)
    }
  })

  // 9 PM on 1 March in New York; 2 March in UTC.
  const publishedAt = '2026-03-02T02:00:00.000Z'

  const createEveningPost = async () => {
    payload = await getPayloadClient()
    const slug = uniqueSlug('post')
    const post = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: richText('An evening post.'),
        kind: 'article',
        publishedAt,
        slug,
        title: `Evening ${slug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    made.push({ collection: 'posts', id: post.id })
    return { id: post.id, slug }
  }

  test('is the day it was published on the site’s clock', async ({ page }) => {
    const { slug } = await createEveningPost()

    await page.goto(`/en/articles/${slug}`)
    const date = page.locator(`time[datetime="${publishedAt}"]`).first()
    // The page's medium date style, as every listing date is: 'Mar 1, 2026'.
    await expect(date).toContainText('Mar')
    await expect(date).toContainText(/\b1\b/)
    await expect(date).not.toContainText(/\b2\b/)
  })

  test('is the same day in a listing’s list, cards and timeline', async ({
    page,
  }) => {
    const post = await createEveningPost()
    const pageSlug = uniqueSlug('dates')
    const listing = (view: string) => ({
      blockType: 'listing',
      selectedDocs: [{ relationTo: 'posts', value: post.id }],
      populateBy: 'selection',
      view,
    })
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: ['list', 'cards', 'timeline'].map(listing),
        slug: pageSlug,
        title: `Dates ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    made.push({ collection: 'pages', id: built.id })

    const response = await page.goto(`/en/${pageSlug}`)
    expect(response?.status()).toBe(200)
    const dates = page.locator(`time[datetime="${publishedAt}"]`)
    await expect(dates).toHaveCount(3)
    for (const date of await dates.all()) {
      await expect(date).toContainText('Mar')
      await expect(date).toContainText(/\b1\b/)
      await expect(date).not.toContainText(/\b2\b/)
    }
  })
})

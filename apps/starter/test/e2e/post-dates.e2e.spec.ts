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
  let postId: number | string | undefined

  test.afterAll(async () => {
    if (payload && postId) {
      await payload
        .delete({ collection: 'posts', id: postId, overrideAccess: true })
        .catch(() => undefined)
    }
  })

  test('is the day it was published on the site’s clock', async ({ page }) => {
    payload = await getPayloadClient()
    const slug = uniqueSlug('post')
    // 9 PM on 1 March in New York; 2 March in UTC.
    const publishedAt = '2026-03-02T02:00:00.000Z'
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
    postId = post.id

    await page.goto(`/en/articles/${slug}`)
    const date = page.locator(`time[datetime="${publishedAt}"]`).first()
    // The page's medium date style, as every listing date is: 'Mar 1, 2026'.
    await expect(date).toContainText('Mar')
    await expect(date).toContainText(/\b1\b/)
    await expect(date).not.toContainText(/\b2\b/)
  })
})

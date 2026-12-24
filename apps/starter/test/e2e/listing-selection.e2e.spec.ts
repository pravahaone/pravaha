import type { Payload } from 'payload'

import { getPayloadClient, richText, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A listing by selection shows every document an editor chose, in the
 * order chosen; its limit, six unless changed, counts only for the other
 * sources.
 */
test.describe('a listing of chosen posts', () => {
  let payload: Payload
  const made: { collection: 'pages' | 'posts'; id: number | string }[] = []

  test.afterAll(async () => {
    for (const { collection, id } of made.reverse()) {
      await payload
        ?.delete({ collection, id, overrideAccess: true })
        .catch(() => undefined)
    }
  })

  test('shows all seven chosen, past the limit of six', async ({ page }) => {
    payload = await getPayloadClient()
    const stamp = uniqueSlug('chosen')
    const titles: string[] = []
    const chosen: (number | string)[] = []
    for (const at of [1, 2, 3, 4, 5, 6, 7]) {
      const title = `Chosen ${stamp} ${at}`
      const post = await payload.create({
        collection: 'posts',
        data: {
          _status: 'published',
          content: richText('A chosen post.'),
          kind: 'article',
          slug: `${stamp}-${at}`,
          title,
        } as never,
        draft: false,
        overrideAccess: true,
      })
      made.push({ collection: 'posts', id: post.id })
      titles.push(title)
      chosen.push(post.id)
    }
    const pageSlug = uniqueSlug('selection')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'listing',
            limit: 6,
            populateBy: 'selection',
            selectedDocs: chosen.map((value) => ({
              relationTo: 'posts',
              value,
            })),
            view: 'list',
          },
        ],
        slug: pageSlug,
        title: `Selection ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    made.push({ collection: 'pages', id: built.id })

    const response = await page.goto(`/en/${pageSlug}`)
    expect(response?.status()).toBe(200)
    for (const title of titles) {
      await expect(page.getByText(title, { exact: true })).toBeVisible()
    }
  })
})

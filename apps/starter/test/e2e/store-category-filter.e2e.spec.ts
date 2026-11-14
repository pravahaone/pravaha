import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * `/store`'s category filter end to end: a category shows its own products
 * and every descendant's, read on the server for the URL's `?category=`
 * (`getCatalog`), and its link is marked active. The tree walk has unit
 * coverage in the store package; this is the URL, the query and the page
 * agreeing.
 */
test.describe('store category filter', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test("selecting a parent category shows a child category's product", async ({
    page,
  }) => {
    // The parent carries no product of its own, its child does: this passes
    // only if the filter walks the subtree.
    const books = await fixtures.category({ title: 'E2E Filter Books' })
    const guides = await fixtures.category({
      parent: books.id,
      title: 'E2E Filter Guides',
    })
    const product = await fixtures.product({
      categories: [guides.id],
      title: 'E2E Filter Trail Guide Vol. 1',
    })

    await page.goto(`/en/store?category=${encodeURIComponent(books.slug)}`)

    await expect(page.getByText(product.title as string)).toBeVisible()
  })

  test('selecting an unrelated category hides the product', async ({
    page,
  }) => {
    const books = await fixtures.category({ title: 'E2E Filter Books 2' })
    const apparel = await fixtures.category({ title: 'E2E Filter Apparel' })
    const product = await fixtures.product({
      categories: [books.id],
      title: 'E2E Filter Local Recipes',
    })

    await page.goto(`/en/store?category=${encodeURIComponent(apparel.slug)}`)

    await expect(page.getByText(product.title as string)).not.toBeVisible()
  })

  test('the category nav link marks the active category', async ({ page }) => {
    const category = await fixtures.category({ title: 'E2E Filter Nav' })

    await page.goto(`/en/store?category=${encodeURIComponent(category.slug)}`)

    // Only the active link carries `font-medium`.
    const link = page.getByRole('link', { name: category.title as string })
    await expect(link).toHaveClass(/font-medium/)
  })
})

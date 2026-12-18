import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The shop's pages as a visitor sees them: the catalog searched by a word
 * of a title, with the word kept in the URL, and a product that tracks
 * stock and has none left, which says so and cannot be added to a cart.
 * The arithmetic of paging and of taking stock is the store package's
 * suite; this is the page and the server agreeing.
 */
test.describe('the shop’s catalog and product page', () => {
  const fixtures = new Fixtures()
  const locations: (number | string)[] = []

  test.afterAll(async () => {
    await fixtures.cleanup()
    const payload = await getPayloadClient()
    for (const id of locations) {
      await payload.delete({
        collection: 'locations',
        id,
        overrideAccess: true,
      })
    }
  })

  test('a search finds a product by a word of its title', async ({ page }) => {
    const word = `Quill${Date.now().toString(36)}`
    const product = await fixtures.product({
      price: 500,
      title: `E2E ${word} pen`,
    })

    await page.goto('/en/store')
    const box = page.getByRole('searchbox', { name: 'Search the products' })
    await box.fill(word)
    await page
      .getByRole('search')
      .filter({ has: box })
      .getByRole('button', { exact: true, name: 'Search' })
      .click()

    await page.waitForURL(/[?&]q=/)
    await expect(
      page.getByRole('link', { exact: true, name: product.title as string }),
    ).toBeVisible()
    await expect(page.getByText(`1 product for “${word}”`)).toBeVisible()
  })

  test('a page number or a search that no catalog has answers the catalog', async ({
    request,
  }) => {
    expect((await request.get('/en/store?page=2')).status()).toBe(200)
    expect
      .soft((await request.get('/en/store?page=1e20')).status(), '?page=1e20')
      .toBe(200)
    expect
      .soft((await request.get('/en/store?q=%00')).status(), '?q=%00')
      .toBe(200)
  })

  test('an item that tracks stock and has none left says it is sold out, and cannot be added', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `E2E shelf ${Date.now().toString(36)}`,
        offersPickup: true,
      } as never,
      overrideAccess: true,
    })
    locations.push(location.id)
    const product = await fixtures.product({
      price: 800,
      title: 'E2E sold out lamp',
    })
    // Before the page is first asked for, so it is rendered as it stands.
    await payload.update({
      collection: 'products',
      data: {
        inventoryByLocation: [{ location: location.id, quantity: 0 }],
        trackStock: true,
      } as never,
      id: product.id,
      overrideAccess: true,
    })

    await page.goto(`/en/store/products/${product.slug}`)
    await expect(page.getByText('Sold out', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { exact: true, name: 'Add to cart' }),
    ).toBeDisabled()
  })
})

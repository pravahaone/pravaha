import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * Who reaches the store's records (the store's slice), through the
 * REST API a signed-in session reaches. Until it, only the superuser did
 * anything, and a content author could make a product collection.
 */
test.describe('the store, by who is asking', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a merchandiser keeps the catalog and reads no order, coupon or setting', async ({
    context,
    page,
  }) => {
    const merchandiser = await auth.createUser({
      roles: ['store:merchandiser'],
    })
    await auth.signIn(context, merchandiser)

    const drafts = await page.request.get('/api/products?draft=true&limit=1')
    expect(drafts.ok()).toBeTruthy()
    expect((await page.request.get('/api/coupons')).status()).toBe(403)
    expect(
      (await page.request.get('/api/globals/store-settings')).status(),
    ).toBe(403)
    const orders = await page.request.get('/api/orders?limit=1')
    expect(orders.ok()).toBeTruthy()
    expect((await orders.json()).totalDocs).toBe(0)
    expect((await page.request.get('/api/transactions')).status()).toBe(403)
  })

  test('fulfillment reads the orders and changes no product; an author does neither', async ({
    context,
    page,
  }) => {
    const fulfillment = await auth.createUser({ roles: ['store:fulfillment'] })
    await auth.signIn(context, fulfillment)
    expect((await page.request.get('/api/transactions?limit=1')).ok()).toBe(
      true,
    )
    const made = await page.request.post('/api/products', {
      data: { slug: 'not-theirs', title: 'Not theirs', weight: 1 },
    })
    expect(made.status()).toBe(403)
    expect((await page.request.get('/api/coupons')).status()).toBe(403)

    await context.clearCookies()
    const author = await auth.createUser({ roles: ['content:author'] })
    await auth.signIn(context, author)
    const collection = await page.request.post('/api/product-collections', {
      data: { slug: 'an-authors', title: 'An author’s' },
    })
    expect(collection.status()).toBe(403)
    expect((await page.request.get('/api/transactions')).status()).toBe(403)
  })
})

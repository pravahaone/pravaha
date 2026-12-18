import type { APIResponse, Page, Route } from '@playwright/test'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A visitor's cart follows them into the account they sign in to: moved to it when the account holds no cart, its lines
 * joined to the one it holds otherwise. The browser keeps no secret after.
 */
test.describe('a guest cart, on signing in', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  /** Opens a guest cart from the product's page; the id the browser keeps it by. */
  const addAsGuest = async (page: Page, slug: string) => {
    await page.goto(`/en/store/products/${slug}`)
    await page.getByRole('button', { name: /add to cart/i }).click()
    await expect(
      page
        .locator('[data-slot="alert-description"]')
        .filter({ hasText: 'Added to your cart.' }),
    ).toBeVisible()
    const id = await page.evaluate(() => localStorage.getItem('store:cart'))
    expect(id).toBeTruthy()
    fixtures.track('carts', id!)
    return id!
  }

  /** The cart's owner and the products on its lines. */
  const getCart = async (id: string) => {
    const payload = await getPayloadClient()
    const cart = (await payload.findByID({
      collection: 'carts',
      depth: 0,
      id,
      overrideAccess: true,
    })) as unknown as {
      customer?: unknown
      items?: { product: unknown }[]
    }
    return {
      customer: cart.customer,
      products: (cart.items ?? []).map((item) => item.product).sort(),
    }
  }

  test('moves to an account that holds no cart', async ({ context, page }) => {
    const book = await fixtures.product({ price: 700, title: 'Guest book' })
    const member = await auth.createUser()
    const guestCart = await addAsGuest(page, book.slug)

    await auth.signIn(context, member)
    await page.goto('/en/store/checkout')
    await expect(page.getByText(book.title).first()).toBeVisible()
    await expect
      .poll(async () => (await getCart(guestCart)).customer)
      .toBe(member.id)
    expect(
      await page.evaluate(() => localStorage.getItem('store:cart_secret')),
    ).toBeNull()
  })

  test('joins the cart the account already holds', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const held = await fixtures.product({ price: 500, title: 'Held book' })
    const added = await fixtures.product({ price: 600, title: 'Added book' })
    const member = await auth.createUser()
    const own = await payload.create({
      collection: 'carts',
      data: {
        customer: member.id,
        items: [{ product: held.id, quantity: 1 }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', own.id)
    await addAsGuest(page, added.slug)

    await auth.signIn(context, member)
    await page.goto('/en/store/checkout')
    await expect
      .poll(async () => (await getCart(String(own.id))).products)
      .toEqual([held.id, added.id].sort())
    await expect(page.getByText(added.title).first()).toBeVisible()
    await expect(page.getByText(held.title).first()).toBeVisible()
  })

  /**
   * Holds the page's first read of the guest's cart and of the account's, and
   * answers them in the order named: both to a busy page, which meets them in
   * one render, or one after the page has shown the other.
   */
  const answerCartsInOrder = async (
    page: Page,
    order: 'guest-first' | 'own-first' | 'together',
    ids: { guest: string; own: string },
  ) => {
    const held: { guest?: [Route, APIResponse]; own?: [Route, APIResponse] } =
      {}
    const seen = new Set<string>()
    const answer = async (which: 'guest' | 'own') => {
      const [route, response] = held[which]!
      await route.fulfill({ response })
    }
    await page.route(/\/api\/carts\/[^/?]+\?/, async (route) => {
      const url = route.request().url()
      const which = url.includes(ids.guest)
        ? 'guest'
        : url.includes(ids.own)
          ? 'own'
          : undefined
      if (!which || seen.has(which) || route.request().method() !== 'GET') {
        return route.continue()
      }
      seen.add(which)
      held[which] = [route, await route.fetch()]
      if (!held.guest || !held.own) return
      if (order === 'together') {
        void page
          .evaluate(() => {
            const end = performance.now() + 400
            while (performance.now() < end);
          })
          .catch(() => undefined)
        await page.waitForTimeout(100)
        await Promise.all([answer('guest'), answer('own')])
        return
      }
      const [first, second] =
        order === 'own-first'
          ? (['own', 'guest'] as const)
          : (['guest', 'own'] as const)
      await answer(first)
      await page.waitForTimeout(400)
      await answer(second)
    })
  }

  for (const [order, when] of [
    ['together', 'both carts answer at once'],
    ['own-first', "the account's cart answers first"],
    ['guest-first', "the guest's cart answers first"],
  ] as const) {
    test(`joins the account's cart when ${when}`, async ({ context, page }) => {
      const payload = await getPayloadClient()
      const held = await fixtures.product({ price: 500, title: 'Held book' })
      const added = await fixtures.product({ price: 600, title: 'Added book' })
      const member = await auth.createUser()
      const own = await payload.create({
        collection: 'carts',
        data: {
          customer: member.id,
          items: [{ product: held.id, quantity: 1 }],
        } as never,
        overrideAccess: true,
      })
      fixtures.track('carts', own.id)
      const guestCart = await addAsGuest(page, added.slug)

      await auth.signIn(context, member)
      await answerCartsInOrder(page, order, {
        guest: guestCart,
        own: String(own.id),
      })
      await page.goto('/en/store/checkout')
      await expect
        .poll(async () => (await getCart(String(own.id))).products)
        .toEqual([held.id, added.id].sort())
      await expect(page.getByText(added.title).first()).toBeVisible()
      await expect(page.getByText(held.title).first()).toBeVisible()
      await expect
        .poll(() =>
          page.evaluate(() => [
            localStorage.getItem('store:cart'),
            localStorage.getItem('store:cart_secret'),
          ]),
        )
        .toEqual([String(own.id), null])
      const left = await payload.find({
        collection: 'carts',
        depth: 0,
        overrideAccess: true,
        where: { id: { equals: guestCart } },
      })
      expect(left.docs).toHaveLength(0)
      await page.unrouteAll({ behavior: 'ignoreErrors' })
    })
  }
})

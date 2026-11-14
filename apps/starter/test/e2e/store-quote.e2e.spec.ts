import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A quote says what it applied as data the page words, and a shipping
 * rate's label in the language the customer reads: the checkout in
 * Spanish shows the editor's Spanish label, a volume discount as its
 * percentage and a pickup as the page's own word.
 */
test.describe('a quote, in the customer’s language', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let previous: Record<string, unknown> = {}

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const current = (await payload.findGlobal({
      slug: 'store-settings',
      depth: 0,
      locale: 'all',
      overrideAccess: true,
    })) as unknown as Record<string, unknown>
    previous = {
      shippingRates: current.shippingRates ?? [],
      taxRates: current.taxRates ?? [],
      volumeTiers: current.volumeTiers ?? [],
    }
    const saved = await payload.updateGlobal({
      slug: 'store-settings',
      data: {
        shippingRates: [
          {
            label: 'Post',
            countries: [],
            bands: [{ upTo: 50_000, amount: 400 }],
          },
        ],
        taxRates: [],
        volumeTiers: [{ threshold: 1, percent: 10 }],
      } as never,
      locale: 'en',
      overrideAccess: true,
    })
    const rate = (saved as unknown as { shippingRates: { id: string }[] })
      .shippingRates[0]!
    await payload.updateGlobal({
      slug: 'store-settings',
      data: {
        shippingRates: [
          {
            id: rate.id,
            label: 'Correo',
            countries: [],
            bands: [{ upTo: 50_000, amount: 400 }],
          },
        ],
      } as never,
      locale: 'es',
      overrideAccess: true,
    })
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload
      .updateGlobal({
        slug: 'store-settings',
        data: previous as never,
        locale: 'all' as never,
        overrideAccess: true,
      })
      .catch(() => {})
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('words the rate, the discount and the pickup', async ({ context }) => {
    const payload = await getPayloadClient()
    const product = await fixtures.product({
      price: 2000,
      title: `Quote book ${Date.now().toString(36)}`,
    })
    const member = await auth.createUser()
    const cart = await payload.create({
      collection: 'carts',
      data: {
        customer: member.id,
        items: [{ product: product.id, quantity: 1 }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', cart.id)
    await auth.signIn(context, member)

    const shipped = await context.request.post('/api/carts/quote?locale=es', {
      data: { fulfillment: { country: 'US', method: 'ship' } },
    })
    expect(shipped.ok()).toBe(true)
    const { quote } = (await shipped.json()) as {
      quote: {
        discounts: { kind: string; percent?: number }[]
        shipping: { label: string }
      }
    }
    expect(quote.shipping.label).toBe('Correo')
    expect(quote.discounts).toEqual([
      expect.objectContaining({ kind: 'volume', percent: 10 }),
    ])

    const english = await context.request.post('/api/carts/quote?locale=en', {
      data: { fulfillment: { country: 'US', method: 'ship' } },
    })
    expect(
      ((await english.json()) as { quote: { shipping: { label: string } } })
        .quote.shipping.label,
    ).toBe('Post')

    const picked = await context.request.post('/api/carts/quote?locale=es', {
      data: { fulfillment: { method: 'pickup' } },
    })
    expect(
      ((await picked.json()) as { quote: { shipping: unknown } }).quote
        .shipping,
    ).toEqual({ amount: 0, available: true, label: '', pickup: true })
  })
})

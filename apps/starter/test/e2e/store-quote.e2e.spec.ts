import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A quote says what it applied as data the page words, and a shipping
 * rate's label in the language the customer reads: the starter's one rate
 * (`payload.config.ts`) is "Correo ordinario" to a customer who reads
 * Spanish and "Standard post" in English, and a pickup is the page's own
 * word. A volume discount is an option the starter leaves unset; the
 * store's integration suite covers its percentage in the quote.
 */
test.describe('a quote, in the customer’s language', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('words the rate and the pickup', async ({ context }) => {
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
      quote: { shipping: { label: string } }
    }
    expect(quote.shipping.label).toBe('Correo ordinario')

    const english = await context.request.post('/api/carts/quote?locale=en', {
      data: { fulfillment: { country: 'US', method: 'ship' } },
    })
    expect(
      ((await english.json()) as { quote: { shipping: { label: string } } })
        .quote.shipping.label,
    ).toBe('Standard post')

    const picked = await context.request.post('/api/carts/quote?locale=es', {
      data: { fulfillment: { method: 'pickup' } },
    })
    expect(
      ((await picked.json()) as { quote: { shipping: unknown } }).quote
        .shipping,
    ).toEqual({ amount: 0, available: true, label: '', pickup: true })
  })
})

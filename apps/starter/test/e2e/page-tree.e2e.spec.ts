import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Pages are a tree and an address is stored: a
 * page beneath another answers at its parent's address and its own slug, in
 * every language (the default language is the fallback), and nowhere else.
 * The fixtures are the spec's own and are removed again; nothing a site
 * wrote is touched.
 */
test.describe('a page beneath a page', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('answers at its parent’s address and its own slug, and not at its slug alone', async ({
    page,
  }) => {
    const parent = await fixtures.page({ bodyText: 'The hub itself.' })
    const child = await fixtures.page({
      bodyText: 'Told beneath the hub.',
      parent: parent.id,
      title: 'Beneath the hub',
    })
    // Children are removed before their parent; cleanup runs newest first.

    const nested = await page.goto(`/en/${parent.slug}/${child.slug}`)
    expect(nested?.status()).toBe(200)
    await expect(page.getByText('Told beneath the hub.')).toBeVisible()

    // Published in English only: there in Spanish too, in English's words.
    const spanish = await page.request.get(`/es/${parent.slug}/${child.slug}`)
    expect(spanish.status()).toBe(200)
    expect(await spanish.text()).toContain('Told beneath the hub.')

    const flat = await page.request.get(`/en/${child.slug}`)
    expect(flat.status()).toBe(404)
  })
})

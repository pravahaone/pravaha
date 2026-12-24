import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A published page that moves is still reached at its old address, in every
 * language, by a temporary redirect to wherever it is now. The
 * rules the move leaves are the platform's own and go when the page moves
 * back. The moves are made through the server, as an editor, since the
 * server's cached rules are refreshed by the hooks that run there and not
 * by a write from this process. The fixtures are the spec's own.
 */
test.describe('a moved page', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is reached at the address it left, in any language, and again at its own once it moves back', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    await auth.signInAs(context, 'content:administrator')
    const rename = async (id: number | string, slug: string) => {
      const response = await context.request.patch(`/api/pages/${id}`, {
        data: { _status: 'published', slug },
      })
      expect(response.status(), `renamed to ${slug}`).toBe(200)
    }
    const hub = await fixtures.page({ bodyText: 'The hub.' })
    const leaf = await fixtures.page({
      bodyText: 'The leaf that moves.',
      parent: hub.id,
      title: 'Leaf that moves',
    })
    const oldPath = `/${hub.slug}/${leaf.slug}`
    const newSlug = `${leaf.slug}-moved`

    await rename(leaf.id, newSlug)

    // The rule is the platform's: from the old address, without a locale.
    const rules = await payload.find({
      collection: 'redirects',
      depth: 0,
      overrideAccess: true,
      where: { from: { equals: oldPath } },
    })
    expect(rules.docs).toHaveLength(1)
    expect(rules.docs[0]?.origin).toBe('automatic')
    expect(rules.docs[0]?.type).toBe('307')
    for (const rule of rules.docs) fixtures.track('redirects', rule.id)

    for (const locale of ['en', 'es']) {
      const response = await page.request.get(`/${locale}${oldPath}`, {
        maxRedirects: 0,
      })
      expect(response.status(), `${locale} redirects`).toBe(307)
      // Next sends the header twice for a redirect from a page; both agree.
      const locations = response
        .headersArray()
        .filter((header) => header.name.toLowerCase() === 'location')
        .map((header) => header.value)
      expect(locations.length).toBeGreaterThan(0)
      for (const location of locations) {
        expect(location).toBe(`/${locale}/${hub.slug}/${newSlug}`)
      }
    }

    const followed = await page.goto(`/en${oldPath}`)
    expect(followed?.status()).toBe(200)
    expect(page.url()).toContain(`/en/${hub.slug}/${newSlug}`)
    await expect(page.getByText('The leaf that moves.')).toBeVisible()

    // Back where it was: the rule is gone and the old address is the page.
    await rename(leaf.id, leaf.slug)
    const left = await payload.count({
      collection: 'redirects',
      overrideAccess: true,
      where: { from: { equals: oldPath } },
    })
    expect(left.totalDocs).toBe(0)
    const own = await page.request.get(`/en${oldPath}`, { maxRedirects: 0 })
    expect(own.status()).toBe(200)
  })
})

/** A rule an editor makes is served with the status its type names. */
test.describe('a permanent rule', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is served with 308, and a temporary one with 307', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const target = await fixtures.page({ bodyText: 'The rule reaches here.' })
    const reference = { relationTo: 'pages', value: target.id }

    for (const type of ['308', '307']) {
      const from = `/${target.slug}-${type}`
      // Through the server, so its cached rules are refreshed.
      const created = await context.request.post('/api/redirects', {
        data: { from, to: { reference, type: 'reference' }, type },
      })
      expect(created.status(), `${type} rule created`).toBe(201)
      fixtures.track('redirects', (await created.json()).doc.id)

      const response = await page.request.get(`/en${from}`, {
        maxRedirects: 0,
      })
      expect(response.status(), `${type} rule served`).toBe(Number(type))
      const locations = response
        .headersArray()
        .filter((header) => header.name.toLowerCase() === 'location')
        .map((header) => header.value)
      expect(locations.length).toBeGreaterThan(0)
      for (const location of locations) {
        expect(location).toBe(`/en/${target.slug}`)
      }
    }
  })
})

test.describe('a rule back to its own path', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('leaves the page there shown, with a query or a last slash', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const fair = await fixtures.page({ bodyText: 'The fair is in the hall.' })

    for (const [from, url] of [
      [`/${fair.slug}`, `/${fair.slug}?ref=flyer`],
      [`/${fair.slug}`, `/${fair.slug}/`],
    ] as const) {
      // Through the server, so its cached rules are refreshed.
      const created = await context.request.post('/api/redirects', {
        data: { from, to: { type: 'custom', url }, type: '307' },
      })
      expect(created.status(), `rule to ${url} created`).toBe(201)
      const id = (await created.json()).doc.id
      fixtures.track('redirects', id)

      const response = await page.request.get(`/en${from}`, {
        maxRedirects: 0,
      })
      expect(response.status(), `served with a rule to ${url}`).toBe(200)
      await page.goto(`/en${from}`)
      await expect(page.getByText('The fair is in the hall.')).toBeVisible()

      const removed = await context.request.delete(`/api/redirects/${id}`)
      expect(removed.status()).toBe(200)
    }
  })
})

import { ADMIN_ROUTE } from '@/routes'
import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The routes the suite touches first, loaded once in a real browser, in
 * order, before any test runs. Against a dev server this is where
 * Turbopack's cold compile happens (the server render on the request, the
 * client bundles on the page's script loads, which a plain fetch never
 * triggers), so its cost lands here, printed per route, not inside whichever
 * test arrives first. Against a production server it reports each route's
 * first-load time. The times are a measurement the platform asks for; a route that takes longer than a minute cold is a
 * finding.
 */
const ROUTES = [
  '/en',
  '/en/legal/terms',
  '/en/login',
  '/en/posts',
  '/en/search?q=a',
  '/en/account',
  '/en/store',
  '/en/donation',
  '/en/locations',
  ADMIN_ROUTE,
] as const

/**
 * A donation is for a location, and one that names none is the main location's; the suite's donations name none. The seed adds a main location
 * where there is none, and a database that was migrated and never seeded
 * gets it here, once, before any worker starts: the first location created
 * is the main one, and it is left in place like the seed's.
 */
test('there is a main location for the suite’s donations', async () => {
  const payload = await getPayloadClient()
  const main = await payload.count({
    collection: 'locations',
    where: { main: { equals: true } },
    overrideAccess: true,
  })
  if (main.totalDocs === 0) {
    await payload.create({
      collection: 'locations',
      data: { active: true, main: true, name: 'Main location', slug: 'main' },
      overrideAccess: true,
    })
  }
})

type Node = {
  children?: Node[]
  fields?: { blockType?: string; value?: string }
  type?: string
}

/**
 * A seeded legal text as whoever keeps it would finish it: the placeholder
 * gone, and each value still empty or in brackets given what the bracket
 * says.
 */
const finished = (node: Node): Node => ({
  ...node,
  ...(node.fields?.blockType === 'legalValue'
    ? {
        fields: {
          ...node.fields,
          value:
            (node.fields.value ?? '').replace(/^\[(.*)\]$/, '$1') || 'stated',
        },
      }
    : {}),
  ...(node.children
    ? {
        children: node.children
          .filter((child) => child.fields?.blockType !== 'legalPlaceholder')
          .map(finished),
      }
    : {}),
})

/**
 * The seed leaves each legal document a draft opening with a placeholder,
 * for whoever keeps the legal text to finish and publish. The suite does
 * it here, once, as a person would: over the API as staff, through the
 * same refusal, and with the server purging the pages and the footer it
 * built before any was published.
 */
test('the seeded legal documents are finished and published', async ({
  context,
}) => {
  const payload = await getPayloadClient()
  const auth = new AuthFixtures()
  const { docs } = await payload.find({
    collection: 'legal-documents',
    depth: 0,
    draft: true,
    overrideAccess: true,
    pagination: false,
  })
  try {
    await auth.signInAsAdmin(context)
    for (const doc of docs) {
      if (doc._status === 'published') continue
      const body = doc.body as unknown as { root: Node }
      const published = await context.request.patch(
        `/api/legal-documents/${String(doc.id)}`,
        {
          data: {
            _status: 'published',
            body: { ...body, root: finished(body.root) },
          },
        },
      )
      expect(published.status(), doc.slug).toBe(200)
    }
  } finally {
    await auth.cleanup()
  }
})

test('warm the routes the suite hits first', async ({ page }, testInfo) => {
  test.setTimeout(20 * 60 * 1000)

  for (const route of ROUTES) {
    const started = Date.now()
    // Idle, not merely loaded: the admin bar fetches the session after
    // hydration, and leaving before it answers aborts the request, which it
    // reports as a console warning the guard would fail on.
    const response = await page.goto(route, {
      timeout: 10 * 60 * 1000,
      waitUntil: 'networkidle',
    })
    const status = response?.status() ?? 0
    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    testInfo.annotations.push({
      type: 'warm-up',
      description: `${route} ${status} ${seconds}s`,
    })
    console.log(`warm-up ${route} ${status} ${seconds}s`)

    expect(
      status,
      `${route} must answer, even with a redirect or a 404`,
    ).toBeLessThan(500)
  }
})

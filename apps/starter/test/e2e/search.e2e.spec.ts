import { Fixtures, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * `/search` against the plugin-search index. The sync runs once per locale
 * into one row, so an index field not marked `localized` holds whichever
 * language synced last: the index looks full and English search works while
 * a Spanish reader finds nothing. No English-only or count-based check sees
 * that, so the Spanish spec checks it both ways.
 *
 * A document is findable only after its sync hook has run, so every
 * assertion polls rather than sleeping: a fixed wait long enough for CI is
 * wasted locally, and one short enough locally flakes on CI.
 */

// Scoped to the result list, not every link in `main`, so the ordering
// check never compares a nav link with a result.
const results = (page: import('@playwright/test').Page) =>
  page.getByTestId('search-results').locator('li a')

// Each poll does a full `page.goto`, and under `next dev` the first also
// compiles `/search`: the 5-second default would pass warm and fail cold.
const POLL = { timeout: 30_000 }

test.describe('/search over the index', () => {
  const fixtures = new Fixtures()

  // Under `next dev` the first request to /search pays its on-demand compile,
  // which can consume most of a poll budget. Pay it once, before any spec polls,
  // so no spec's outcome depends on running first.
  test.beforeAll(async ({ request }) => {
    await request.get('/en/search?q=warm-up')
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('finds a phrase from the MIDDLE of a post body', async ({ page }) => {
    // A token in no title, slug or other document, so only the body text
    // can match it.
    const needle = uniqueSlug('needle')

    const doc = await fixtures.post({
      bodyText: `Some preamble text. ${needle} And some trailing text.`,
      title: 'A post whose title does not contain the needle',
    })

    await expect
      .poll(
        async () => {
          await page.goto(`/en/search?q=${needle}`)
          return page.getByText(doc.title!).count()
        },
        {
          ...POLL,
          message: 'the post should become findable by a body phrase',
        },
      )
      .toBeGreaterThan(0)
  })

  test('finds a phrase in a PAGE body (the layout-blocks arm)', async ({
    page,
  }) => {
    const needle = uniqueSlug('needle')

    // Pages keep their body in `layout` blocks, posts in `content` and legal
    // documents in `body`; a match on one proves nothing about the others.
    const doc = await fixtures.page({ bodyText: `Intro. ${needle} Outro.` })

    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${needle}`)
        return page.getByText(doc.title!).count()
      }, POLL)
      .toBeGreaterThan(0)
  })

  test('finds a phrase in a LEGAL DOCUMENT body', async ({ page }) => {
    const needle = uniqueSlug('needle')
    const doc = await fixtures.legalDocument({
      bodyText: `Clause one. ${needle}`,
    })

    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${needle}`)
        return page.getByText(doc.title!).count()
      }, POLL)
      .toBeGreaterThan(0)
  })

  test('⚠️ A SPANISH QUERY FINDS SPANISH BODY TEXT', async ({ page }) => {
    // The check from the file header: it fails if an index field loses
    // `localized: true`.
    const spanishNeedle = uniqueSlug('búsqueda')
    const englishNeedle = uniqueSlug('english')

    const doc = await fixtures.post({
      bodyText: `English body containing ${englishNeedle}.`,
      title: 'Localization clobber fixture',
    })

    await fixtures.translate({
      collection: 'posts',
      data: {
        content: (await import('./fixtures/content')).richText(
          `Contenido en español con ${spanishNeedle} aquí.`,
        ),
        title: 'Título en español',
      },
      id: doc.id,
      locale: 'es',
    })

    // The Spanish text must be findable in the Spanish locale.
    await expect
      .poll(
        async () => {
          await page.goto(`/es/search?q=${encodeURIComponent(spanishNeedle)}`)
          return page.getByText('Título en español').count()
        },
        {
          ...POLL,
          message: '⚠️ CLOBBER: es bodyText is missing or holds English',
        },
      )
      .toBeGreaterThan(0)

    // And the converse: the English needle is still found in English, since
    // Spanish overwriting English would leave the first assertion passing.
    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${englishNeedle}`)
        return page.getByText('Localization clobber fixture').count()
      }, POLL)
      .toBeGreaterThan(0)
  })

  test('a PAGE outranks a POST for the same query', async ({ page }) => {
    const needle = uniqueSlug('rank')

    const postDoc = await fixtures.post({
      bodyText: `post body ${needle}`,
      title: 'Ranking fixture post',
    })
    const pageDoc = await fixtures.page({
      bodyText: `page body ${needle}`,
      title: 'Ranking fixture page',
    })

    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${needle}`)
        return results(page).count()
      }, POLL)
      .toBeGreaterThanOrEqual(2)

    // Priorities sort ascending, so a low number ranks first; read as
    // higher-is-better they would invert the order with no other symptom.
    const texts = await results(page).allInnerTexts()
    const pageIndex = texts.findIndex((t) => t.includes(pageDoc.title!))
    const postIndex = texts.findIndex((t) => t.includes(postDoc.title!))

    expect(pageIndex).toBeGreaterThanOrEqual(0)
    expect(postIndex).toBeGreaterThanOrEqual(0)
    expect(pageIndex).toBeLessThan(postIndex)
  })

  test('unpublishing REMOVES a document from results', async ({ page }) => {
    const needle = uniqueSlug('vanish')
    const doc = await fixtures.post({
      bodyText: `vanishing body ${needle}`,
      title: 'Vanishing fixture',
    })

    await expect
      .poll(async () => {
        await page.goto(`/en/search?q=${needle}`)
        return page.getByText(doc.title!).count()
      }, POLL)
      .toBeGreaterThan(0)

    await fixtures.unpublish({ collection: 'posts', id: doc.id })

    // A disclosure test: the index is read publicly because it holds only
    // what is published, so a document left in it after unpublishing is
    // served through `/search` and `/api/search`.
    await expect
      .poll(
        async () => {
          await page.goto(`/en/search?q=${needle}`)
          return page.getByText(doc.title!).count()
        },
        {
          ...POLL,
          message:
            '⚠️ DISCLOSURE: an unpublished document is still in the index',
        },
      )
      .toBe(0)
  })

  test('an EMPTY query does not claim there are no results', async ({
    page,
  }) => {
    // With nothing typed there was no search, so "No results found." would
    // describe a search never performed.
    await page.goto('/en/search')

    await expect(page.getByText('No results found.')).toHaveCount(0)
  })
  test('in another language, says how much the default one holds and links there', async ({
    page,
  }) => {
    const needle = uniqueSlug('needle')
    await fixtures.page({ bodyText: `Intro. ${needle} Outro.` })

    // The page is written in English only: a Spanish search finds nothing
    // of it, and says what the same search finds in English.
    await expect
      .poll(async () => {
        await page.goto(`/es/search?q=${needle}`)
        return page.locator('[data-search-elsewhere]').count()
      }, POLL)
      .toBe(1)
    await expect(page.getByTestId('search-results')).toHaveCount(0)
    await expect(page.locator('[data-search-elsewhere]')).toContainText(
      '1 resultado en inglés.',
    )
    await page.getByRole('link', { name: 'Buscar en inglés' }).click()
    await expect(page).toHaveURL(new RegExp(`/en/search\\?q=${needle}$`))
    await expect(page.getByTestId('search-results')).toBeVisible()
  })
})

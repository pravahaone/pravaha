import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The language a shared page says it is in, and the other languages it
 * names, in the rendered `<head>`: `og:locale` is the language of the
 * page's words, and `og:locale:alternate` each other language the page is
 * published in. This site sets no country, so a language stands alone.
 */
test.describe('the language of a shared page', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  const locales = async (page: import('@playwright/test').Page) => ({
    alternates: await page
      .locator('meta[property="og:locale:alternate"]')
      .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content'))),
    own: await page
      .locator('meta[property="og:locale"]')
      .first()
      .getAttribute('content'),
  })

  test('names each other language the page is published in', async ({
    page,
  }) => {
    const doc = await fixtures.page({ bodyText: 'shared locale fixture' })
    await fixtures.translate({
      collection: 'pages',
      data: { title: 'Título en español' },
      id: doc.id,
      locale: 'es',
    })

    await page.goto(`/en/${doc.slug}`)
    expect(await locales(page)).toEqual({ alternates: ['es'], own: 'en' })

    await page.goto(`/es/${doc.slug}`)
    expect(await locales(page)).toEqual({ alternates: ['en'], own: 'es' })
  })

  test('names no language the page was never written in', async ({ page }) => {
    const doc = await fixtures.page({ bodyText: 'one language fixture' })

    await page.goto(`/en/${doc.slug}`)
    expect(await locales(page)).toEqual({ alternates: [], own: 'en' })

    // Spanish shows the English words, so it says it is English.
    await page.goto(`/es/${doc.slug}`)
    expect(await locales(page)).toEqual({ alternates: [], own: 'en' })
  })
})

import { Fixtures } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Open Graph and canonical metadata: `og:url` names the page in its own
 * locale, `og:title` follows the page's title, and a page with no document
 * emits no `og:image`, on a site with no share image, rather than a
 * placeholder that does not exist.
 *
 * Read through `page.goto`, not a raw fetch: Next resolves metadata by
 * merging layouts and routes, and a fetch of the HTML stops covering that
 * merge once anything streams.
 */

const content = (page: import('@playwright/test').Page, selector: string) =>
  page.locator(selector).first().getAttribute('content')

test.describe('Open Graph metadata', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('og:url is absolute and LOCALE-CORRECT, not the site root', async ({
    baseURL,
    page,
  }) => {
    const doc = await fixtures.page({ bodyText: 'canonical url fixture' })

    /*
      `es` gets its own published translation, so its page is its own: a
      language the page was never written in names the default language's
      page instead (the next spec). `title` is required and localized on
      `pages`, so the translation carries one or fails validation.
    */
    await fixtures.translate({
      collection: 'pages',
      data: { title: 'Título en español' },
      id: doc.id,
      locale: 'es',
    })

    for (const locale of ['en', 'es'] as const) {
      await page.goto(`/${locale}/${doc.slug}`)

      // The exact URL, locale included: a non-empty check would pass with
      // every page claiming the site root.
      expect(await content(page, 'meta[property="og:url"]')).toBe(
        `${baseURL}/${locale}/${doc.slug}`,
      )
      // A language the page is written in is its own canonical page.
      expect(
        await page
          .locator('link[rel="canonical"]')
          .first()
          .getAttribute('href'),
      ).toBe(`${baseURL}/${locale}/${doc.slug}`)
    }
  })

  test('a language the page was never written in names the default language’s page as canonical', async ({
    baseURL,
    page,
  }) => {
    const doc = await fixtures.page({ bodyText: 'untranslated fixture' })
    const canonical = () =>
      page.locator('link[rel="canonical"]').first().getAttribute('href')

    // Never written in Spanish: the English words, and the English page.
    await page.goto(`/es/${doc.slug}`)
    expect(await canonical()).toBe(`${baseURL}/en/${doc.slug}`)
    expect(await content(page, 'meta[property="og:url"]')).toBe(
      `${baseURL}/en/${doc.slug}`,
    )
  })

  test('og:title follows the PAGE title, not the site name', async ({
    page,
  }) => {
    // `/search` sets `metadata.title` and no `openGraph`. Next copies `title`
    // into `og:title` only while `openGraph.title` is empty, so a layout that
    // filled it would break this page.
    await page.goto('/en/search')

    const title = await page.title()
    const ogTitle = await content(page, 'meta[property="og:title"]')

    expect(title).toContain('Search')
    expect(ogTitle).toBe(title)
  })

  test('non-document pages emit NO og:image where the site has none', async ({
    page,
  }) => {
    /*
      Absent, not a placeholder: these pages share the site's image, and the
      seed sets none. A missing og:image lets a platform use its own plain
      layout; a broken one shows a broken image.
    */
    for (const path of ['/en/search', '/en/account']) {
      await page.goto(path)

      await expect(page.locator('meta[property="og:image"]')).toHaveCount(0)
      await expect(page.locator('meta[property="og:url"]')).toHaveCount(0)
    }
  })

  test('the dead template asset appears NOWHERE', async ({ page }) => {
    // `/website-template-OG.webp` is not in `public/`, so any reference to it
    // advertises a 404, whichever source file would put it there.
    for (const path of ['/en', '/en/search', '/en/account']) {
      await page.goto(path)

      expect(await page.content()).not.toContain('website-template-OG')
    }
  })
})

/**
 * The schema.org structured data a search engine reads from the page's
 * `application/ld+json` scripts: the organization on every page, the trail
 * on a nested page, the article on a post.
 */
test.describe('structured data', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  const structured = async (page: import('@playwright/test').Page) =>
    (
      await page.locator('script[type="application/ld+json"]').allTextContents()
    ).map((text) => JSON.parse(text) as Record<string, unknown>)

  test('a nested page names the organization and its trail', async ({
    baseURL,
    page,
  }) => {
    const parent = await fixtures.page({
      bodyText: 'trail parent',
      title: 'Trail parent',
    })
    const child = await fixtures.page({
      bodyText: 'trail child',
      parent: String(parent.id),
      title: 'Trail child',
    })

    await page.goto(`/en/${parent.slug}/${child.slug}`)
    const data = await structured(page)

    expect(data.find((item) => item['@type'] === 'Organization')).toMatchObject(
      {
        url: `${baseURL}/en`,
      },
    )
    expect(
      data.find((item) => item['@type'] === 'BreadcrumbList'),
    ).toMatchObject({
      itemListElement: [
        {
          item: `${baseURL}/en/${parent.slug}`,
          name: 'Trail parent',
          position: 1,
        },
        {
          item: `${baseURL}/en/${parent.slug}/${child.slug}`,
          name: 'Trail child',
          position: 2,
        },
      ],
    })

    // A page at the top has no trail.
    await page.goto(`/en/${parent.slug}`)
    expect(
      (await structured(page)).some(
        (item) => item['@type'] === 'BreadcrumbList',
      ),
    ).toBe(false)
  })

  test('a post is an article', async ({ baseURL, page }) => {
    const doc = await fixtures.post({
      bodyText: 'article fixture',
      title: 'Article fixture',
    })

    // `/posts/<slug>` sends the reader on to the post's own section.
    await page.goto(`/en/posts/${doc.slug}`)

    expect(
      (await structured(page)).find((item) => item['@type'] === 'Article'),
    ).toMatchObject({
      headline: 'Article fixture',
      mainEntityOfPage: `${baseURL}${new URL(page.url()).pathname}`,
    })
  })
})

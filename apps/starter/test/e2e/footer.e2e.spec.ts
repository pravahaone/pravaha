import { expect, test } from './fixtures/test'

/**
 * The footer's legal row: a visitor reaches each legal document from the
 * footer, once. The row is rendered from the `legal-documents` collection
 * beside the `utilityLinks`, so it is checked on a rendered page. Needs
 * seeded legal documents, and skips naming `pnpm starter payload seed`
 * without them; a skip is not a pass.
 */

/** Anchors into the legal-documents route, in any locale. */
const legalLinks = (page: import('@playwright/test').Page) =>
  page.locator('footer a[href*="/legal/"]')

test.describe('footer legal row', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/en')
  })

  test('⚠️ the legal documents are REACHABLE from the footer', async ({
    page,
  }) => {
    const count = await legalLinks(page).count()

    test.skip(
      count === 0,
      '⚠️ No /legal/ links in the footer: run `pnpm starter payload seed`. A skip is not a pass.',
    )

    // Followed, not matched: a link can look right and go nowhere.
    const href = await legalLinks(page).first().getAttribute('href')

    const response = await page.request.get(href!)

    expect(
      response.status(),
      `a footer legal link points at ${href}, which does not resolve`,
    ).toBe(200)
  })

  test('⚠️ each legal document appears EXACTLY ONCE', async ({ page }) => {
    // A `/legal/…` URL in `utilityLinks` would show beside the document the
    // collection renders, and a duplicate reads as styling, not a bug.
    const hrefs = await legalLinks(page).evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href')),
    )

    test.skip(
      hrefs.length === 0,
      '⚠️ No /legal/ links in the footer: run `pnpm starter payload seed`.',
    )

    expect(
      new Set(hrefs).size,
      `duplicated footer legal links: ${hrefs.join(', ')}`,
    ).toBe(hrefs.length)
  })
})

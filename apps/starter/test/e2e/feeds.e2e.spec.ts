import { expect, test } from './fixtures/test'

/**
 * What the site publishes is followable as RSS: one feed per language at a
 * locale-prefixed address, discoverable from the page it belongs to, with
 * the site's main feed discoverable from every page, and linked from the
 * footer.
 */
test.describe('feeds', () => {
  const feedLinks = (html: string) =>
    [...html.matchAll(/<link[^>]*type="application\/rss\+xml"[^>]*>/g)].map(
      ([tag]) => tag.match(/href="([^"]+)"/)?.[1] ?? '',
    )

  test('the main feed is RSS, in the page’s language', async ({ request }) => {
    const response = await request.get('/en/feeds/posts')
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/rss+xml')
    const body = await response.text()
    expect(body).toContain('<language>en</language>')
    expect(body).toContain('/en/feeds/posts" rel="self"')
  })

  test('a section names its own feed beside the site’s main one', async ({
    request,
  }) => {
    const home = feedLinks(await (await request.get('/en')).text())
    expect(home).toEqual([expect.stringMatching(/\/en\/feeds\/posts$/)])

    const articles = feedLinks(await (await request.get('/en/articles')).text())
    expect(articles).toEqual([
      expect.stringMatching(/\/en\/feeds\/posts$/),
      expect.stringMatching(/\/en\/feeds\/articles$/),
    ])
  })

  test('the footer links the feeds', async ({ page }) => {
    await page.goto('/en')
    const footer = page.getByRole('contentinfo')
    await expect(
      footer.getByRole('link', { name: 'All posts' }),
    ).toHaveAttribute('href', /\/en\/feeds\/posts$/)
  })
})

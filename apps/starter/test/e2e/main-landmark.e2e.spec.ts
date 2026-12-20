import { expect, test } from './fixtures/test'

/**
 * Every page has one main landmark, which a screen reader jumps to: what
 * the page itself draws, between the site's header and its footer and
 * without either. The home page's hero sits under the header, a list page
 * has an ordinary header, a sign-in page has no header at all, and the last
 * is the site's 404.
 */
for (const path of [
  '/en',
  '/en/posts',
  '/en/auth/which-address',
  '/en/no-such-page',
]) {
  test(`${path} has one main landmark, without the header and footer`, async ({
    page,
  }) => {
    await page.goto(path)
    const main = page.getByRole('main')
    await expect(main).toHaveCount(1)
    await expect(main).toBeVisible()
    await expect(main.locator('header[data-header]')).toHaveCount(0)
    await expect(main.locator('[data-site-footer]')).toHaveCount(0)
    // The page's main heading is part of it.
    await expect(page.locator('h1')).not.toHaveCount(0)
    await expect(page.locator('h1:not(main h1)')).toHaveCount(0)
  })
}

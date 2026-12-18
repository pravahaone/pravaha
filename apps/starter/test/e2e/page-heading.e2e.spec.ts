import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The main heading of a page: exactly one `<h1>`, and on a page with no hero
 * it is the page's title. The seeded pages give each hero type, a post, a
 * listing and an account page.
 */
test.describe('the main heading', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  for (const [path, title] of [
    ['/en/contact', 'Contact'],
    ['/en/annual-reports', 'Reports and accounts'],
  ] as const) {
    test(`of ${path}, a page with no hero, is its title`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('h1')).toHaveText(title)
    })
  }

  for (const [kind, path] of [
    ['the home page (high impact hero)', '/en'],
    ['a page with a low impact hero', '/en/our-story'],
    ['a page with a medium impact hero', '/en/leadership'],
    ['a page with no hero', '/en/contact'],
    ['a post', '/en/articles/digital-horizons'],
    ['the posts listing', '/en/posts'],
  ] as const) {
    test(`is on ${kind} once`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.locator('h1')).toHaveCount(1)
    })
  }

  test('is on an account page once', async ({ context, page }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')
    await expect(page.locator('h1')).toHaveCount(1)
  })
})

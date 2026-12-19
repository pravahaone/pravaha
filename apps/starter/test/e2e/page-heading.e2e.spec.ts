import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/** The seeded site's name, which its home page is titled with. */
const SITE_NAME = 'Your Site Full Name'

/**
 * The main heading of a page: exactly one `<h1>`, the first-level heading of
 * its hero's text, else its title. The seeded home page and the pages with no
 * hero show their title; the low and medium impact heroes hold an `<h1>` of
 * their own, the same words.
 */
test.describe('the main heading', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  for (const [kind, path, title] of [
    ['the home page (high impact hero)', '/en', SITE_NAME],
    ['a page with a medium impact hero', '/en/leadership', 'Leadership'],
    ['a page with a low impact hero', '/en/our-story', 'Our story'],
    ['a page with no hero', '/en/contact', 'Contact'],
    [
      'a page with no hero and text',
      '/en/annual-reports',
      'Reports and accounts',
    ],
    ['a post', '/en/articles/digital-horizons', /Digital Horizons/],
  ] as const) {
    test(`of ${kind} is its name`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('h1')).toHaveText(title)
    })
  }

  test('of the home page names the site, as its tab does, once each', async ({
    page,
  }) => {
    await page.goto('/en')
    await expect(page).toHaveTitle(SITE_NAME)
    // The footer names the site too, outside the page's own content.
    const names = page
      .getByRole('article')
      .first()
      .getByRole('heading', { exact: true, name: SITE_NAME })
    await expect(names).toHaveCount(1)
    await expect(page.locator('h1')).toHaveText(SITE_NAME)
  })

  test('is on the posts listing once', async ({ page }) => {
    await page.goto('/en/posts')
    await expect(page.locator('h1')).toHaveCount(1)
  })

  test('is on an account page once', async ({ context, page }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')
    await expect(page.locator('h1')).toHaveCount(1)
  })
})

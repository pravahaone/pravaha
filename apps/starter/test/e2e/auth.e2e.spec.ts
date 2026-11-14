import { AuthFixtures } from './fixtures/auth'
import { atPanel, expect, panel, test } from './fixtures/test'

/**
 * Authenticated surfaces and the role boundaries: the account page, the
 * admin panel and the edit bar.
 * Sessions come from `fixtures/auth.ts`, which skips the login form and
 * email verification; their own specs cover those.
 */

test.describe('authenticated surfaces', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('the account page is UNREACHABLE anonymously', async ({ page }) => {
    // The negative case: without it a broken guard would pass with the rest.
    await page.goto('/en/account')

    // Asserted on the content, not a redirect target, which may change while
    // the guard must not.
    await expect(page.getByText('Your details')).toHaveCount(0)
  })

  test('a signed-in member sees their own account page', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()

    // Before the first visit, so the page's request carries the session.
    await auth.signIn(context, user)

    await page.goto('/en/account')

    await expect(page.getByText('Your details')).toBeVisible()

    // The address proves this is this user's page, not a shell for anyone;
    // scoped to `#account-emails`, as the address can appear more than once
    // and `getByText` matches hidden elements too.
    await expect(
      page.locator('#account-emails').getByText(user.email),
    ).toBeVisible()

    // The edit bar is gated on roles, not on a session, and in the browser
    // off `/api/users/me`, so only an assertion notices it regress.
    await expect(page.locator('[data-edit-bar]')).toHaveCount(0)
  })

  test('⚠️ a MEMBER cannot reach the admin panel', async ({
    context,
    page,
  }) => {
    // Admin entry is gated on `isStaff`. Payload renders its own unauthorized
    // view rather than a 403, so the dashboard's absence is the assertion.
    await auth.signInAs(context, null)

    await page.goto(panel())

    await expect(
      page.getByRole('link', { name: /^Collections$|Dashboard/i }),
    ).toHaveCount(0)
  })

  test('an ADMIN can reach the admin panel', async ({ context, page }) => {
    // The positive control: without it "a member is blocked" would pass on a
    // panel broken for everyone.
    await auth.signInAsAdmin(context)

    await page.goto(panel())

    await expect(page).toHaveURL(atPanel())
    await expect(page.locator('body')).not.toContainText(
      'You are not allowed to perform this action',
    )
    // The dashboard itself: Payload's unauthorized view is under the panel's
    // path too, so the URL alone does not prove entry.
    await expect(page.locator('.dashboard')).toBeVisible()
    await expect(
      page.locator(`nav a[href="${panel('/collections/users')}"]`),
    ).toBeVisible()
  })

  test('the edit bar IS shown to staff, and edits the page on screen', async ({
    context,
    page,
  }) => {
    // The positive control for the member case; staff who lose the bar know
    // the panel's URL and never report it. The home page is a CMS document,
    // so the edit link must point at its admin form.
    await auth.signInAsAdmin(context)

    await page.goto('/en')

    const bar = page.locator('[data-edit-bar]')
    await expect(bar).toBeVisible()
    await expect(bar.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      panel(),
    )
    await expect(bar.getByRole('link', { name: 'Edit page' })).toHaveAttribute(
      'href',
      new RegExp(`^${panel('/collections/pages')}/[^/]+$`),
    )
  })
})

import {
  actionLinkIn,
  AuthFixtures,
  freshEmail,
  mailSink,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import {
  addAppWithoutPassword,
  joinByLink,
  pressSignInLink,
} from './fixtures/link-member'
import { expect, test, type Page } from './fixtures/test'

/** Whoever the page is signed in as, as the server says. */
const signedInAs = async (page: Page): Promise<string | undefined> => {
  const answer = await page.request.get('/api/users/me')
  const { user } = (await answer.json()) as { user?: { email?: string } | null }
  return user?.email
}

/**
 * An account that joined by an emailed link has no password. When it turns on
 * an authenticator app it has no other complete way in, so its emailed link
 * still opens it: the account is not left without a way in.
 */
test.describe('a member who joined by an emailed link and turned on an app', () => {
  test.skip(!mailSink.dir(), 'needs the mail sink')
  const auth = new AuthFixtures()
  const email = freshEmail()

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })

  test('signs out and comes back in with the emailed link', async ({
    context,
    page,
  }) => {
    test.setTimeout(180_000)

    // Joins by an emailed link: no password is ever set.
    await joinByLink(page, email)
    await page.goto('/en/account/security')
    expect(await signedInAs(page)).toBe(email)

    // Has an authenticator app. The Security tab offers one only to an
    // account with a password, so this is an account that turned it on
    // before, or through Better Auth's own route.
    await addAppWithoutPassword(context, auth)

    // Signs out.
    await context.clearCookies()
    expect(await signedInAs(page)).toBeUndefined()

    // Asks for an emailed link on the sign-in screens, opens it and presses.
    await page.goto('/en/login/magic-link?redirectTo=%2Fen%2Faccount')
    await page.locator('#email').fill(email)
    // The welcome mail came since the account was made, so the link is the
    // first mail from here on that carries one.
    const marker = mailSink.latestFor(email)?.file
    await page.locator('form button[type="submit"]').click()
    const linkMail = () =>
      mailSink.all(email, marker).find(({ text }) => text.includes('token='))
    await expect.poll(linkMail, { timeout: 15_000 }).toBeTruthy()
    await pressSignInLink(page, actionLinkIn(linkMail()?.text ?? ''))

    // The link is this account's one way in, so it opens the account.
    await expect(page).toHaveURL(/\/en\/account$/, { timeout: 20_000 })
    await expect(page.locator('#account-emails').getByText(email)).toBeVisible({
      timeout: 20_000,
    })
  })
})

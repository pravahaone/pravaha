import { AuthFixtures, freshEmail, mailSink } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { addAppWithoutPassword, joinByLink } from './fixtures/link-member'
import { addAuthenticator, addPasskey } from './fixtures/passkey'
import { expect, test, type Page } from './fixtures/test'

const SIZES = [
  { height: 844, width: 390 },
  { height: 900, width: 1440 },
] as const

const enableApp = (page: Page) =>
  page.getByRole('button', { name: 'Enable two-factor' })
const addApp = (page: Page) =>
  page.getByRole('button', { name: 'Add an authenticator app', exact: true })

/**
 * An authenticator app is a code asked after a password, and nowhere else:
 * a member with a passkey, an app and no password signs in by the passkey
 * and is never asked for the app's code. So the Security tab offers the
 * app only to an account that has a password; one without is offered the
 * passkey, which is a whole second step by itself.
 */
test.describe('a member with no password', () => {
  test.skip(!mailSink.dir(), 'needs the mail sink')
  const auth = new AuthFixtures()
  const emails: string[] = []

  const join = async (page: Page) => {
    const email = freshEmail()
    emails.push(email)
    await joinByLink(page, email)
    return email
  }

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { in: emails } },
    })
  })

  test('with a passkey and an app, signs in by the passkey and is never asked for the app code', async ({
    context,
    page,
  }) => {
    test.setTimeout(180_000)
    await addAuthenticator(context, page)
    const email = await join(page)
    await addPasskey(page)
    await addAppWithoutPassword(context, auth)

    await context.clearCookies()
    const asked: string[] = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) asked.push(new URL(frame.url()).pathname)
    })
    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')
    await page.getByRole('button', { name: /passkey/i }).click()

    await expect(page).toHaveURL(/\/en\/account$/, { timeout: 20_000 })
    await expect(page.locator('#account-emails').getByText(email)).toBeVisible({
      timeout: 20_000,
    })
    expect(asked.filter((path) => path.includes('two-factor'))).toEqual([])
  })

  for (const size of SIZES) {
    test(`is not offered an authenticator app on the Security tab, and is offered a passkey, at ${size.width} wide`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      await join(page)
      await page.goto('/en/account/security')

      const passkeys = page.locator('#account-passkeys')
      await expect(
        passkeys.getByRole('button', { name: 'Add passkey', exact: true }),
      ).toBeVisible({ timeout: 20_000 })
      await expect(enableApp(page)).toHaveCount(0)
      await expect(addApp(page)).toHaveCount(0)
      expect(
        await page.evaluate(() => {
          const root = document.documentElement
          return root.scrollWidth - root.clientWidth
        }),
        'nothing is wider than the page',
      ).toBe(0)
    })
  }

  test('with a passkey, is not offered an authenticator app beside it', async ({
    context,
    page,
  }) => {
    await addAuthenticator(context, page)
    await join(page)
    await addPasskey(page)
    await page.reload()

    await expect(
      page.locator('#account-passkeys').getByText('E2E key'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page
        .locator('#account-two-factor')
        .getByText('Two-factor authentication is on'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(addApp(page)).toHaveCount(0)
    await expect(enableApp(page)).toHaveCount(0)
  })
})

/** The control: the app stays on offer to an account with a password. */
test.describe('a member with a password', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('is offered an authenticator app on the Security tab, and beside a passkey', async ({
    context,
    page,
  }) => {
    await addAuthenticator(context, page)
    const member = await auth.createUser()
    await auth.signIn(context, member)
    await page.goto('/en/account/security')
    await expect(enableApp(page).first()).toBeVisible({ timeout: 20_000 })

    await addPasskey(page)
    await page.reload()
    await expect(addApp(page)).toBeVisible({ timeout: 20_000 })
  })
})

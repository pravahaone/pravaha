import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A passkey, end to end through the screens: added on the security tab,
 * then used on the sign-in screen with no email or password typed. Chromium
 * provides the authenticator over the DevTools protocol, a virtual platform
 * one that holds discoverable credentials, verifies the user and answers
 * every ceremony at once. The session the passkey is added from is a
 * fixture's; the sign-in under test is the browser's own.
 *
 * Passkey autofill (conditional mediation) is switched off, since the button
 * is the path under test: an authenticator that answers at once could sign
 * the member in while the page sits loaded, and the button would be gone.
 *
 * No `throttleSignIn` before the passkey sign-in: a passkey never spends the
 * `/sign-in/email` budget it paces, and a second wait could hold the test
 * past its timeout.
 */
test.describe('a passkey', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('added on the security tab signs the member in', async ({
    context,
    page,
  }) => {
    await page.addInitScript(() => {
      if (window.PublicKeyCredential) {
        PublicKeyCredential.isConditionalMediationAvailable = async () => false
      }
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('WebAuthn.enable')
    await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        automaticPresenceSimulation: true,
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        protocol: 'ctap2',
        transport: 'internal',
      },
    })

    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account/security')
    await page.getByRole('button', { name: 'Add passkey', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill('E2E key')
    await dialog
      .getByRole('button', { name: 'Add passkey', exact: true })
      .click()
    await expect(dialog).toBeHidden({ timeout: 20_000 })
    await expect(page.getByText('E2E key')).toBeVisible()

    // The passkey is the account's second step from this moment: the field
    // a role that asks for two-step verification reads is on.
    const payload = await getPayloadClient()
    await expect
      .poll(
        async () =>
          (
            await payload.findByID({
              collection: 'users',
              id: user.id,
              overrideAccess: true,
            })
          ).twoFactorEnabled,
      )
      .toBe(true)
    // The tab says so, offers an app beside the passkey, and shows no form
    // to turn two-step off: the passkey keeps it on while it is held.
    await page.reload()
    await expect(
      page
        .locator('#account-two-factor')
        .getByText('Two-factor authentication is on'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByRole('button', {
        name: 'Add an authenticator app',
        exact: true,
      }),
    ).toBeVisible()
    await expect(page.getByText('Turn off two-step verification')).toHaveCount(
      0,
    )
    // Closing the account asks this member for no code: they have none.
    await page.goto('/en/account/delete-account')
    await expect(page.locator('#delete-account-password')).toBeVisible({
      timeout: 20_000,
    })
    await expect(page.locator('#delete-account-code')).toHaveCount(0)

    // An account whose passkey was stored without the mark is marked when
    // the passkey signs it in.
    await payload.db.updateOne({
      collection: 'users',
      data: { twoFactorEnabled: false },
      returning: false,
      where: { id: { equals: user.id } },
    })

    // Signed out: the passkey alone signs back in.
    await context.clearCookies()
    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')
    await page.getByRole('button', { name: 'Continue with Passkey' }).click()
    await expect(page).toHaveURL(/\/en\/account$/, { timeout: 20_000 })
    await expect(
      page.locator('#account-emails').getByText(user.email),
    ).toBeVisible({ timeout: 20_000 })
    expect(
      (
        await payload.findByID({
          collection: 'users',
          id: user.id,
          overrideAccess: true,
        })
      ).twoFactorEnabled,
    ).toBe(true)
  })
})

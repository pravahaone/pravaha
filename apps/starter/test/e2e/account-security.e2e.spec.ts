import { formatDateTime } from '@pravahaone/core/lib'

import { AUTH_ORIGIN, AuthFixtures, secretFromSetupKey } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The Security tab: better-auth-ui's cards inside profile's provider, and
 * the rule for who may add a second factor or a passkey, which the tab
 * shows and the server holds (`enrollmentGuardPlugin`).
 *
 * Registering a passkey is `passkey.e2e.spec.ts`'s. The unverified-address
 * refusal is not reached here: an unverified account cannot sign in, so no
 * browser gets to that branch, and the unit test holds it.
 */
test.describe('the Security tab', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a password member turns on two-factor through the card', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/en/account/security')
    for (const heading of [
      'Active sessions',
      'Change password',
      'Two-factor authentication',
      'Passkeys',
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible({
        timeout: 20_000,
      })
    }
    // When and from where this session signed in, beside the sessions card.
    await expect(page.locator('#account-current-session')).toContainText(
      'Signed in:',
    )
    // Where codes go is a choice only once two-factor is on.
    await expect(page.locator('#account-two-factor-channel')).toHaveCount(0)
    // Each card's one action sits beside its heading: the two-factor and
    // passkeys cards' empty states do not offer it a second time.
    await expect(page.getByRole('button', { name: 'Add passkey' })).toHaveCount(
      1,
    )
    await expect(
      page.getByRole('button', { name: 'Enable two-factor' }),
    ).toHaveCount(1)

    await page.getByRole('button', { name: 'Enable two-factor' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('#two-factor-password').fill(user.password)
    await dialog.getByRole('button', { name: 'Enable two-factor' }).click()

    // The setup key is the manual-entry form of the QR code: the same
    // secret an authenticator app would hold.
    const setupKey = await dialog
      .locator('#two-factor-setup-key')
      .inputValue({ timeout: 15_000 })
    // Better Auth allows three `/two-factor/*` requests in ten seconds from
    // one address, and parallel workers share it: a refusal for that is
    // waited out and the code given again, never taken as the answer.
    const code = dialog.locator('input[autocomplete="one-time-code"]').first()
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const verified = page.waitForResponse((response) =>
        response.url().includes('/two-factor/verify-totp'),
      )
      await code.fill('')
      await code.fill(await auth.totpCode(secretFromSetupKey(setupKey)))
      if ((await verified).status() !== 429) break
      await page.waitForTimeout(11_000)
    }

    // A full code submits itself; then the backup codes, once.
    await expect(dialog.getByText(/^Save these somewhere safe/)).toBeVisible({
      timeout: 15_000,
    })
    await dialog.getByRole('button', { name: 'Done' }).click()

    await expect(
      page
        .locator('#account-two-factor')
        .getByText('Two-factor authentication is on'),
    ).toBeVisible()
    // The rest of the page reads the account again: the channel choice
    // appears and the checklist counts the step done, with the step that
    // asks for an app or a passkey, which the app now fills.
    await expect(page.locator('#account-two-factor-channel')).toBeVisible()
    await expect(
      page.locator('#account-checklist').getByText('2 of 5 done'),
    ).toBeVisible()

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.twoFactorEnabled).toBe(true)
  })

  test('a member turns two-factor off with a code, and the page says so', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const { secret } = await auth.enableTotp(context, user)

    await page.goto('/en/account/security')
    const form = page.locator('form', {
      hasText: 'Turn off two-step verification',
    })
    await form.getByLabel('Password', { exact: true }).fill(user.password)
    // As above: a refusal for the shared request budget is waited out.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const answered = page.waitForResponse((response) =>
        response.url().includes('/two-factor/disable'),
      )
      await form
        .getByLabel('Code', { exact: true })
        .fill(await auth.totpCode(secret))
      await form.getByRole('button', { name: 'Turn off' }).click()
      if ((await answered).status() !== 429) break
      await page.waitForTimeout(11_000)
    }

    // With no reload: a notice, the card's offer to turn it on, and neither
    // the form nor the choice of where codes go.
    await expect(
      page
        .getByRole('region', { name: 'Notifications' })
        .getByText('Two-factor authentication is off'),
    ).toBeVisible()
    await expect(form).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Enable two-factor' }),
    ).toBeVisible()
    await expect(page.locator('#account-two-factor-channel')).toHaveCount(0)
  })

  test('a member whose only way in is the mailbox may add a passkey, and is not offered the app', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    // The session stays; the password goes. What is left is the state a
    // magic-link-only account would be in.
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'accounts',
      overrideAccess: true,
      where: {
        and: [
          { user: { equals: user.id } },
          { providerId: { equals: 'credential' } },
        ],
      },
    })

    // The app's code is asked after a password, which this account has
    // not, so the tab offers the passkey and not the app.
    await page.goto('/en/account/security')
    await expect(
      page
        .locator('#account-passkeys')
        .getByRole('button', { name: 'Add passkey', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByRole('button', { name: 'Enable two-factor' }),
    ).toHaveCount(0)

    // The server agrees on the passkey: a verified address is all it asks.
    const register = await context.request.get(
      '/api/auth/passkey/generate-register-options',
      { failOnStatusCode: false, headers: { origin: AUTH_ORIGIN } },
    )
    expect(register.status()).toBe(200)

    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.twoFactorEnabled).not.toBe(true)
  })
})

/**
 * A member's own act on the member's clock: the
 * account's zone over the browser's, which here is half a world away.
 */
test.describe("the session line, on the member's clock", () => {
  const auth = new AuthFixtures()
  test.use({ timezoneId: 'Asia/Tokyo' })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test("shows when the session signed in in the account's zone", async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'users',
      data: { timezone: 'Europe/London' } as never,
      id: user.id,
      overrideAccess: true,
    })
    await auth.signIn(context, user)
    const session = (
      await payload.find({
        collection: 'sessions',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        sort: '-createdAt',
        where: { user: { equals: user.id } },
      })
    ).docs[0]!
    // London's clock, the zone named, as every reader's time is.
    const inLondon = formatDateTime(
      new Date(session.createdAt).toISOString(),
      'en',
      'Europe/London',
      { dateStyle: 'medium', timeStyle: 'short' },
    )

    await page.goto('/en/account/security')
    await expect(page.locator('#account-current-session')).toContainText(
      `Signed in: ${inLondon}`,
      { timeout: 20_000 },
    )
  })
})

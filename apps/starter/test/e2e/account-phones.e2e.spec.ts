import { formatPhoneDisplay } from '@pravahaone/core/lib'

import {
  AuthFixtures,
  secretFromSetupKey,
  throttleSignIn,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { smsSink } from './fixtures/sms'
import { expect, test, type Page } from './fixtures/test'

/**
 * A number from the US fictional range (555-01xx), so no handset is ever
 * texted. A number is unique across profiles and the range is a hundred
 * numbers, so a draw is checked against what this run has drawn and
 * against the database, where a run that died leaves its accounts.
 */
const drawnThisRun = new Set<string>()
const freshNumber = async (): Promise<string> => {
  const payload = await getPayloadClient()
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const suffix = String(Math.floor(Math.random() * 100)).padStart(2, '0')
    const number = `+131255501${suffix}`
    if (drawnThisRun.has(number)) continue
    const held = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { 'phones.number': { equals: number } },
    })
    if (held.totalDocs > 0) continue
    drawnThisRun.add(number)
    return number
  }
  throw new Error(
    'account-phones.e2e: every number of the 555-01xx test range is held by an account; clear the leftovers of earlier runs.',
  )
}

/** The row of the Profile tab's phone list that shows `display`. */
const phoneRow = (page: Page, display: string) =>
  page
    .locator('#account-phones')
    .getByRole('listitem')
    .filter({ hasText: display })

/** Opens a row's menu and picks `item`. */
const rowAction = async (page: Page, display: string, item: string) => {
  await page
    .locator('#account-phones')
    .getByRole('button', { name: `Actions for ${display}` })
    .click()
  await page.getByRole('menuitem', { name: item, exact: true }).click()
}

/**
 * A phone number on the account page, from the Profile tab to the Security
 * tab. A member adds a number and it is listed Unverified; Verify texts a
 * code, and entering it marks the number Verified and, as the first
 * verified number, Primary. With two-step sign-in on, "Where to send
 * one-time codes" offers a text message to that number, and choosing it
 * sticks. Signing in on the sign-in screen then stops at the two-factor
 * challenge, where the one-time code the member asks for is texted to that
 * number, and entering it signs the member in. Editing the verified number
 * lists the new one as Unverified and not Primary; the text-message choice
 * is then disabled and codes go back to email.
 *
 * Better Auth allows three `/two-factor/*` requests in ten seconds from one
 * address, shared by parallel workers: a refusal for that is waited out and
 * the request made again, never taken as the answer.
 */
test.describe('a phone number on the account page', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    test.skip(
      !smsSink.enabled(),
      'SMS_PROVIDER is not "sink": set SMS_PROVIDER=sink and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('verified by code, offered for one-time codes, texts the sign-in code, and unverified again once edited', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const number = await freshNumber()
    const display = formatPhoneDisplay(number)

    // Add the number.
    await page.goto('/en/account')
    await expect(
      page.getByRole('heading', { name: 'Phone numbers' }),
    ).toBeVisible({ timeout: 20_000 })
    // A first visit reports the device's zone, and Payload writes an
    // account whole, its stored numbers included: the report lands first,
    // or it can write the account back without the number added next.
    const payload = await getPayloadClient()
    await expect
      .poll(
        async () =>
          (
            (await payload.findByID({
              collection: 'users',
              id: user.id,
              overrideAccess: true,
            })) as { deviceTimezone?: null | string }
          ).deviceTimezone,
        { timeout: 20_000 },
      )
      .toBeTruthy()
    await page
      .locator('#account-phones')
      .getByRole('button', { name: 'Add a phone number' })
      .click()
    const addDialog = page.getByRole('dialog')
    await expect(
      addDialog.getByRole('heading', { name: 'Add a phone number' }),
    ).toBeVisible()
    await addDialog.getByLabel('Number').fill(number)
    await addDialog.getByRole('button', { name: 'Add number' }).click()
    await expect(addDialog).toBeHidden()

    const added = phoneRow(page, display)
    await expect(added.getByText('Unverified', { exact: true })).toBeVisible()
    await expect(added.getByText('Primary', { exact: true })).toHaveCount(0)

    // Verify it: the dialog texts a code on opening.
    const before = smsSink.latestFor(number)?.file
    await rowAction(page, display, 'Verify')
    const verifyDialog = page.getByRole('dialog')
    await expect(
      verifyDialog.getByRole('heading', { name: 'Verify your phone number' }),
    ).toBeVisible()
    await expect(
      verifyDialog.locator('[data-slot=alert-description]', {
        hasText: `We sent a code to ${display}.`,
      }),
    ).toBeVisible()
    const code = smsSink.code(await smsSink.waitFor(number, { after: before }))
    await verifyDialog.getByRole('textbox', { name: 'Code' }).fill(code)
    await verifyDialog
      .getByRole('button', { name: 'Verify', exact: true })
      .click()
    await expect(verifyDialog).toBeHidden()

    await expect(
      page.locator('[data-slot=alert-description]', {
        hasText: `${display} is verified and is now your primary number.`,
      }),
    ).toBeVisible()
    const verified = phoneRow(page, display)
    await expect(verified.getByText('Verified', { exact: true })).toBeVisible()
    await expect(verified.getByText('Primary', { exact: true })).toBeVisible()
    await expect(verified.getByText('Unverified', { exact: true })).toHaveCount(
      0,
    )

    // Where codes go is a choice once two-step sign-in is on: turn it on
    // through the card.
    await page.goto('/en/account/security')
    await expect(
      page.getByRole('heading', { name: 'Two-factor authentication' }),
    ).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Enable two-factor' }).click()
    const twoFactorDialog = page.getByRole('dialog')
    await twoFactorDialog.locator('#two-factor-password').fill(user.password)
    await twoFactorDialog
      .getByRole('button', { name: 'Enable two-factor' })
      .click()
    const setupKey = await twoFactorDialog
      .locator('#two-factor-setup-key')
      .inputValue({ timeout: 15_000 })
    const totp = twoFactorDialog
      .locator('input[autocomplete="one-time-code"]')
      .first()
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const verified = page.waitForResponse((response) =>
        response.url().includes('/two-factor/verify-totp'),
      )
      await totp.fill('')
      await totp.fill(await auth.totpCode(secretFromSetupKey(setupKey)))
      if ((await verified).status() !== 429) break
      await page.waitForTimeout(11_000)
    }
    await expect(
      twoFactorDialog.getByText(/^Save these somewhere safe/),
    ).toBeVisible({ timeout: 15_000 })
    await twoFactorDialog.getByRole('button', { name: 'Done' }).click()

    // The number is offered, and choosing it is stored.
    const channel = page.locator('#account-two-factor-channel')
    await expect(
      channel.getByRole('heading', { name: 'Where to send one-time codes' }),
    ).toBeVisible()
    const delivery = channel.getByRole('radiogroup', {
      name: 'One-time code delivery',
    })
    const byEmail = delivery.getByRole('radio', {
      name: `Email (${user.email})`,
    })
    const bySms = delivery.getByRole('radio', {
      name: `Text message to ${display}`,
    })
    await expect(byEmail).toBeChecked()
    await expect(bySms).toBeEnabled()
    await bySms.click()
    await expect(
      channel.locator('[data-slot=alert-description]', {
        hasText: `One-time codes will be texted to ${display}.`,
      }),
    ).toBeVisible()
    await expect(bySms).toBeChecked()

    const chosen = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(chosen.twoFactorOtpChannel).toBe('sms')

    // Signed out, the sign-in screen asks for the second step, and the
    // one-time code goes to the number by text message.
    await context.clearCookies()
    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(user.password)
    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/en\/login\/two-factor/, {
      timeout: 20_000,
    })

    // The challenge opens on the authenticator; the code method is the
    // other one it offers.
    await page.getByRole('button', { name: 'Use a code we send you' }).click()
    const beforeSignIn = smsSink.latestFor(number)?.file
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const sent = page.waitForResponse((response) =>
        response.url().includes('/two-factor/send-otp'),
      )
      await page.getByRole('button', { name: 'Send me a code' }).click()
      if ((await sent).status() !== 429) break
      await page.waitForTimeout(11_000)
    }
    const signInCode = smsSink.code(
      await smsSink.waitFor(number, { after: beforeSignIn }),
    )

    // A full code submits itself.
    const codeInput = page.getByRole('textbox', { name: 'Code we sent you' })
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const verifiedOtp = page.waitForResponse((response) =>
        response.url().includes('/two-factor/verify-otp'),
      )
      await codeInput.fill('')
      await codeInput.fill(signInCode)
      if ((await verifiedOtp).status() !== 429) break
      await page.waitForTimeout(11_000)
    }
    await expect(page).toHaveURL(/\/en\/account$/, { timeout: 20_000 })
    await expect(
      page.locator('#account-emails').getByText(user.email),
    ).toBeVisible({ timeout: 20_000 })

    // Edit the verified number, in the session the challenge created.
    const replacement = await freshNumber()
    const replacementDisplay = formatPhoneDisplay(replacement)
    await page.goto('/en/account')
    await expect(
      phoneRow(page, display).getByText('Primary', { exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await rowAction(page, display, 'Edit')
    const editDialog = page.getByRole('dialog')
    await expect(
      editDialog.getByRole('heading', { name: 'Edit phone number' }),
    ).toBeVisible()
    await editDialog.getByLabel('Number').fill(replacement)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    const edited = phoneRow(page, replacementDisplay)
    await expect(edited.getByText('Unverified', { exact: true })).toBeVisible()
    await expect(edited.getByText('Primary', { exact: true })).toHaveCount(0)
    await expect(phoneRow(page, display)).toHaveCount(0)

    // What the page shows after the edit is what is stored.
    await page.reload()
    const reloaded = phoneRow(page, replacementDisplay)
    await expect(reloaded.getByText('Unverified', { exact: true })).toBeVisible(
      { timeout: 20_000 },
    )
    await expect(reloaded.getByText('Primary', { exact: true })).toHaveCount(0)

    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.phones).toHaveLength(1)
    expect(stored.phones?.[0]).toMatchObject({
      number: replacement,
      verified: false,
      isPrimary: false,
    })
    expect(stored.phoneNumber ?? null).toBeNull()
    expect(stored.phoneNumberVerified).toBe(false)
    expect(stored.twoFactorOtpChannel).toBe('email')

    // No verified number: the text-message choice is disabled and codes go
    // by email.
    await page.goto('/en/account/security')
    const channelAfter = page.locator('#account-two-factor-channel')
    await expect(channelAfter).toBeVisible({ timeout: 20_000 })
    const deliveryAfter = channelAfter.getByRole('radiogroup', {
      name: 'One-time code delivery',
    })
    await expect(
      deliveryAfter.getByRole('radio', {
        name: 'Text message - verify a phone number on the Profile tab first',
      }),
    ).toBeDisabled()
    await expect(
      deliveryAfter.getByRole('radio', { name: `Email (${user.email})` }),
    ).toBeChecked()
    await expect(channelAfter.getByText(replacementDisplay)).toHaveCount(0)
  })
})

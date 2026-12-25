import { formatPhoneDisplay } from '@pravahaone/core/lib'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test, type Page } from './fixtures/test'

/**
 * The consent box of a site that asks for consent to texts (`sms.consent`
 * in the profile plugin's options). The starter asks for none, so a run of
 * the whole suite leaves these out. They run alone, with this file named,
 * on a server built and started with `E2E_SMS_CONSENT` set to the words of
 * the box, and with the same variable set for the run: the starter's config
 * turns the option on with them.
 */
const WORDS = process.env.E2E_SMS_CONSENT ?? ''

type Consent = {
  agreed?: boolean | null
  agreedAt?: null | string
  locale?: null | string
  words?: null | string
}

/** The stored consent of each of the account's numbers, by number. */
const getStored = async (id: number | string) =>
  new Map(
    (
      (
        (await (
          await getPayloadClient()
        ).findByID({
          collection: 'users',
          depth: 0,
          id,
          overrideAccess: true,
        })) as { phones?: { number: string; smsConsent?: Consent }[] | null }
      ).phones ?? []
    ).map((row) => [row.number, row.smsConsent ?? {}]),
  )

/** A number of the US fictional range that no account holds. */
const freshNumber = async (): Promise<string> => {
  const payload = await getPayloadClient()
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const suffix = String(Math.floor(Math.random() * 100)).padStart(2, '0')
    const number = `+131255501${suffix}`
    const held = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { 'phones.number': { equals: number } },
    })
    if (held.totalDocs === 0) return number
  }
  throw new Error(
    'phone-consent.e2e: every number of the 555-01xx test range is held by an account; clear the leftovers of earlier runs.',
  )
}

const edit = async (page: Page, display: string) => {
  await page
    .locator('#account-phones')
    .getByRole('button', { name: `Actions for ${display}` })
    .click()
  await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(
    dialog.getByRole('heading', { name: 'Edit phone number' }),
  ).toBeVisible()
  return dialog
}

test.describe('the consent to texts of a site that asks for it', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('is kept only when the member ticks the box, with the words shown, and ends with the tick or the number', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const number = await freshNumber()
    const display = formatPhoneDisplay(number)

    await page.goto('/en/account')
    await expect(
      page.getByRole('heading', { name: 'Phone numbers' }),
    ).toBeVisible({ timeout: 20_000 })
    // A first visit reports the device's zone in a write of the whole
    // account: it lands first, or it can write the account back without
    // the number added next.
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

    // Added with the box as it is drawn: unticked, so no consent.
    await page
      .locator('#account-phones')
      .getByRole('button', { name: 'Add a phone number' })
      .click()
    const addDialog = page.getByRole('dialog')
    const addBox = addDialog.getByRole('checkbox', { name: WORDS })
    await expect(addBox).toBeVisible()
    await expect(addBox).not.toBeChecked()
    await addDialog.getByLabel('Number', { exact: true }).fill(number)
    await addDialog.getByRole('button', { name: 'Add number' }).click()
    await expect(addDialog).toBeHidden()
    expect((await getStored(user.id)).get(number)?.agreed ?? false).toBe(false)

    // Ticked: the server's own time, and the site's words.
    const before = Date.now()
    let dialog = await edit(page, display)
    await dialog.getByRole('checkbox', { name: WORDS }).check()
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).toBeHidden()
    const given = (await getStored(user.id)).get(number)!
    expect(given).toMatchObject({ agreed: true, locale: 'en', words: WORDS })
    expect(Date.parse(given.agreedAt!)).toBeGreaterThanOrEqual(before - 5000)
    expect(Date.parse(given.agreedAt!)).toBeLessThanOrEqual(Date.now() + 5000)

    // Shown ticked again, and unticked by another number typed in its place.
    const other = await freshNumber()
    dialog = await edit(page, display)
    const box = dialog.getByRole('checkbox', { name: WORDS })
    await expect(box).toBeChecked()
    await dialog.getByLabel('Number', { exact: true }).fill(other)
    await expect(box).not.toBeChecked()
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).toBeHidden()
    const after = await getStored(user.id)
    expect(after.has(number)).toBe(false)
    expect(after.get(other)?.agreed ?? false).toBe(false)
    expect(after.get(other)?.agreedAt ?? null).toBeNull()
  })

  test("is asked for and kept in the stays tab's dialog too", async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const number = await freshNumber()

    await page.goto('/en/account/reservations')
    await page.getByRole('button', { name: 'Add a phone number' }).click()
    const dialog = page.getByRole('dialog')
    const box = dialog.getByRole('checkbox', { name: WORDS })
    await expect(box).not.toBeChecked()
    await box.check()
    await dialog.getByLabel('Number', { exact: true }).fill(number)
    await dialog.getByRole('button', { name: 'Add number' }).click()
    await expect(dialog).toBeHidden()
    await expect
      .poll(async () => (await getStored(user.id)).get(number))
      .toMatchObject({ agreed: true, locale: 'en', words: WORDS })
  })
})

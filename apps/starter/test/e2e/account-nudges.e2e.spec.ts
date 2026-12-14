import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * What is outstanding on an account, told one way in three places: the box
 * above every account page, the number on the header's avatar, and the
 * reminder outside the account area. A fresh member has three optional steps
 * open (a name, a passkey, two-factor sign-in) and nothing required of
 * them.
 */
test.describe('account nudges', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('the checklist stands above every account page and the avatar counts it', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    // Another tab's page: the card is there, folded to its heading.
    await page.goto('/en/account/orders')
    const card = page.locator('#account-checklist')
    await expect(card.getByText('0 of 3 done')).toBeVisible()
    await expect(card.getByText('Add a passkey')).toBeHidden()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('3')
    await expect(
      page.getByRole('button', { name: /^Your account, 3 things to do/ }),
    ).toBeVisible()

    // The box is the reminder here; no toast repeats it.
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)

    // Unfolded, every step is listed, and an action on another tab's target
    // is a link there.
    await card.getByRole('button', { name: 'Show steps' }).click()
    await expect(card.getByRole('listitem')).toHaveCount(3)
    // (`Button` rendering a link keeps the button role.)
    await expect(
      card.locator('a', { hasText: 'Add your name' }),
    ).toHaveAttribute('href', '/en/account#account-name')

    // On the Profile tab it is open, and a finished step is ticked, not
    // dropped. The step reaches its card even when the member's document is
    // slow to come, as on a busy server: the card it points at arrives with
    // the checklist, not a request later.
    const slowly = '**/api/users/me'
    await page.route(slowly, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      await route.continue()
    })
    await page.goto('/en/account')
    await card.getByRole('button', { name: 'Add your name' }).click()
    const profile = page.locator('#account-name')
    await expect(profile.getByLabel(/^First name/)).toBeFocused()
    await page.unroute(slowly)
    await profile.getByLabel(/^First name/).fill('Ada')
    await profile.getByLabel(/^Last name/).fill('Lovelace')
    await profile.getByRole('button', { name: 'Save changes' }).click()

    await expect(card.getByText('1 of 3 done')).toBeVisible()
    await expect(
      card.getByRole('img', { exact: true, name: 'Done' }),
    ).toHaveCount(1)
    await expect(card.getByRole('listitem')).toHaveCount(3)
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('2')
  })

  test('the name step goes to the profile card, where the name parts and the name shown are saved', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/en/account')
    const card = page.locator('#account-checklist')
    await card.getByRole('button', { name: 'Add your name' }).click()

    const profile = page.locator('#account-name')
    const given = profile.getByLabel(/^First name/)
    await expect(given).toBeFocused()
    await given.fill('Ada')
    await profile.getByLabel(/^Last name/).fill('Lovelace')
    await profile.getByLabel(/^Pronouns/).click()
    await page.getByRole('option', { name: 'she/her' }).click()
    await profile.getByRole('button', { name: 'Save changes' }).click()

    // The fixture signs up with a name the parts did not make, as a
    // provider's sign-up does, so the parts leave it.
    const details = page.locator('#account-details')
    await expect(details.getByText('E2E fixture user')).toBeVisible()
    await expect(details.getByText('(she/her)')).toBeVisible()
    await expect(card.getByText('1 of 3 done')).toBeVisible()

    // The name shown is the member's own, family name first if they write it
    // so.
    await profile.getByLabel('Name as shown').fill('Lovelace Ada')
    await profile.getByRole('button', { name: 'Save changes' }).click()
    await expect(details.getByText('Lovelace Ada')).toBeVisible()

    // Put back to unset, the pronouns leave the name.
    await profile.getByLabel(/^Pronouns/).click()
    await page.getByRole('option', { name: 'Not specified' }).click()
    await profile.getByRole('button', { name: 'Save changes' }).click()
    await expect(details.getByText('(she/her)')).toHaveCount(0)
  })

  test('outside the account area one toast reminds, and can be told to stop', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/en')
    const toast = page
      .locator('[data-sonner-toast]')
      .filter({ hasText: 'Finish setting up your profile' })
    await expect(toast).toBeVisible()
    await expect(toast.getByText('3 optional steps left')).toBeVisible()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('3')

    await toast.getByRole('button', { name: 'Do not remind me' }).click()
    await expect(toast).toBeHidden()
    // The steps leave the number with the reminder.
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveCount(0)

    // The card stays, and is where a member changes their mind.
    await page.goto('/en/account')
    const card = page.locator('#account-checklist')
    await expect(
      card.getByText('Reminders about these steps are off.'),
    ).toBeVisible()
    await card.getByRole('button', { name: 'Remind me again' }).click()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('3')
  })

  test('changed terms are asked for on every account page and always count', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'users',
      data: { termsAcceptedVersion: '0.9' },
      id: user.id,
      overrideAccess: true,
    })
    await auth.signIn(context, user)

    await page.goto('/en/account/security')
    const notice = page
      .getByRole('alert')
      .filter({ hasText: 'Our terms have changed' })
    await expect(notice).toBeVisible()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('4')

    // Turning the optional reminders off leaves what is required counted.
    const card = page.locator('#account-checklist')
    await card.getByRole('button', { name: 'Show steps' }).click()
    await card
      .getByRole('button', { name: 'Do not remind me about these' })
      .click()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('1')

    await notice
      .getByRole('button', {
        name: 'I am at least 16 years old and accept the terms',
      })
      .click()
    await expect(notice).toBeHidden()
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveCount(0)
  })

  test('a role held shows as a badge on the member’s own Profile tab', async ({
    context,
    page,
  }) => {
    const editor = await auth.createUser({ roles: ['content:administrator'] })
    await auth.signIn(context, editor)

    await page.goto('/en/account')
    const badges = page.getByRole('list', { name: 'Your badges' })
    await expect(badges.getByRole('button', { name: /^Editor/ })).toBeVisible()
    await expect(badges.getByRole('listitem')).toHaveCount(1)

    // The header's avatar counts things to do and carries nothing else.
    await expect(page.locator('[data-slot=avatar-badge]')).toHaveText('3')
  })
})

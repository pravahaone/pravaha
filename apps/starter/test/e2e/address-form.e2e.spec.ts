import type { Locator, Page } from '@playwright/test'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The address a member writes follows its country, from Google's address
 * metadata: which parts it has and in what order, what they are called,
 * which are required, a state chosen from the country's list and stored by
 * its code, and a postal code held to the country's pattern.
 */
test.describe('an address form that follows the country', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  /**
   * Google's address check answers "unavailable" when its script does not
   * load, and the form saves what was entered; whether a site has a
   * key does not change what the spec sees.
   */
  const withoutGoogle = (page: Page) =>
    page.route('https://maps.googleapis.com/**', (route) =>
      route.fulfill({ body: '', status: 503 }),
    )

  const openAddDialog = async (page: Page, locale: string, name: string) => {
    await withoutGoogle(page)
    await page.goto(`/${locale}/account`)
    await page
      .locator('#account-addresses')
      .getByRole('button', { name })
      .click()
    return page.getByRole('dialog')
  }

  /**
   * Picks an option by typing its name, and waits for the list to close.
   * A combobox that already shows the name has it chosen: typing the same
   * name changes nothing and opens no list.
   *
   * Now and then a click on the option leaves the list open with nothing
   * chosen. The option is clicked again only while the list is still open,
   * so a chosen option is never clicked twice.
   */
  const choose = async (dialog: Locator, label: string, option: string) => {
    const input = dialog.getByLabel(label, { exact: true })
    if ((await input.inputValue()) === option) return
    await input.fill(option)
    const page = dialog.page()
    const list = page.getByRole('listbox')
    await expect(async () => {
      if (await list.isVisible()) {
        await page
          .getByRole('option', { exact: true, name: option })
          .click({ timeout: 2000 })
      }
      await expect(list).toBeHidden({ timeout: 1000 })
    }).toPass()
  }

  test('a US address takes its state from the list and holds the ZIP code to its pattern', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const dialog = await openAddDialog(page, 'en', 'Add an address')

    await dialog.getByLabel('Label (optional)', { exact: true }).fill('Home')
    await choose(dialog, 'Country', 'United States')
    await dialog.getByLabel('Street', { exact: true }).fill('1 Main Street')
    await dialog.getByLabel('City', { exact: true }).fill('Springfield')
    await dialog.getByLabel('ZIP code', { exact: true }).fill('6270')
    await dialog.getByRole('button', { name: 'Add address' }).click()

    await expect(
      dialog.getByText(
        'That postal code does not look right for the country chosen.',
      ),
    ).toBeVisible()
    await expect(
      dialog.getByText('An address in United States needs this.'),
    ).toBeVisible()

    await choose(dialog, 'State', 'Illinois')
    await dialog.getByLabel('ZIP code', { exact: true }).fill('62701')
    await dialog.getByRole('button', { name: 'Add address' }).click()
    await expect(dialog).toBeHidden()

    await expect(page.locator('#account-addresses')).toContainText(
      '1 Main Street, Springfield, Illinois, 62701',
    )
    // The label the store's checkout lists the address by.
    await expect(page.locator('#account-addresses')).toContainText('Home')
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.addresses?.[0]).toMatchObject({
      country: 'US',
      label: 'Home',
      postalCode: '62701',
      region: 'IL',
    })
  })

  test('the parts, their names and their order change with the country', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const dialog = await openAddDialog(page, 'en', 'Add an address')

    await choose(dialog, 'Country', 'India')
    await expect(dialog.getByLabel('State', { exact: true })).toBeVisible()
    await expect(
      dialog.getByLabel('PIN code', { exact: true }),
    ).toHaveAttribute('placeholder', '110034')

    await choose(dialog, 'Country', 'Japan')
    await expect(dialog.getByLabel('Prefecture', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('City', { exact: true })).toHaveCount(0)
    await choose(dialog, 'Prefecture', 'Tokyo')

    await choose(dialog, 'Country', 'United Kingdom')
    await expect(dialog.getByLabel('Post town', { exact: true })).toBeVisible()
    await expect(dialog.getByLabel('Prefecture', { exact: true })).toHaveCount(
      0,
    )

    await choose(dialog, 'Country', 'Ireland')
    await expect(
      dialog.getByLabel('County (optional)', { exact: true }),
    ).toBeVisible()
    await expect(
      dialog.getByLabel('Eircode (optional)', { exact: true }),
    ).toBeVisible()

    // Germany writes the postal code before the town.
    await choose(dialog, 'Country', 'Germany')
    const labels = await dialog.locator('label').allTextContents()
    expect(labels.indexOf('Postal code')).toBeLessThan(labels.indexOf('City'))
  })

  test('the labels are the reader’s language’s', async ({ context, page }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const dialog = await openAddDialog(page, 'es', 'Añadir una dirección')

    await choose(dialog, 'País', 'India')
    await expect(dialog.getByLabel('Código PIN', { exact: true })).toBeVisible()
    await choose(dialog, 'Estado', 'West Bengal')
  })
})

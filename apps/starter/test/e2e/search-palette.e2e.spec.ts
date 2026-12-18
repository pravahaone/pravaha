import { expect, test, type Page } from './fixtures/test'

/**
 * The header's search palette behaves as a dialog: it opens on a press and
 * from the keyboard, closes on a press outside it and on Escape, and gives
 * focus back to the control that opened it; a result followed from it
 * closes it.
 */

const searchControl = (page: Page) =>
  page.getByRole('banner').getByRole('button', { exact: true, name: 'Search' })

const palette = (page: Page) =>
  page.getByRole('dialog', { name: 'Site search' })

const searchBox = (page: Page) =>
  palette(page).getByRole('combobox', {
    name: 'Search pages, posts and legal documents',
  })

test.describe('the search palette', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1440 })
    await page.goto('/en')
    await page.waitForLoadState('networkidle')
  })

  test('opens on a press on its control', async ({ page }) => {
    await searchControl(page).click()

    await expect(palette(page)).toBeVisible()
    await expect(searchBox(page)).toBeFocused()
  })

  test('opens from the keyboard, on its control and with its shortcut', async ({
    page,
  }) => {
    await searchControl(page).focus()
    await page.keyboard.press('Enter')
    await expect(palette(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(palette(page)).toBeHidden()

    await page.keyboard.press('ControlOrMeta+k')
    await expect(palette(page)).toBeVisible()
    await expect(searchBox(page)).toBeFocused()
  })

  test('closes on a press outside it and gives focus back to its control', async ({
    page,
  }) => {
    await searchControl(page).click()
    await expect(palette(page)).toBeVisible()

    await page.mouse.click(8, 880)

    await expect(palette(page)).toBeHidden()
    await expect(searchControl(page)).toBeFocused()
  })

  test('closes on Escape and gives focus back to its control', async ({
    page,
  }) => {
    await searchControl(page).click()
    await expect(searchBox(page)).toBeFocused()

    await page.keyboard.press('Escape')

    await expect(palette(page)).toBeHidden()
    await expect(searchControl(page)).toBeFocused()
  })

  test('closes when a result is followed', async ({ page }) => {
    await searchControl(page).click()
    await searchBox(page).fill('story')
    const result = palette(page).getByRole('option', { name: /Our story/ })

    await result.click()

    await page.waitForURL((url) => url.pathname !== '/en')
    await expect(palette(page)).toBeHidden()
  })
})

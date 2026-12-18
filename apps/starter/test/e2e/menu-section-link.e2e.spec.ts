import { expect, test, type Locator, type Page } from './fixtures/test'

/**
 * A header section that is both a page and a panel draws a link
 * beside the panel's control. Following that link closes the panel, as a
 * link inside the panel does (`menu-panel-links.e2e.spec.ts`). The seeded
 * header's "Visit" section is such a one.
 */

const DESKTOP = { height: 900, width: 1440 }
const NEUTRAL = { x: 8, y: 700 }

/** The control of the first panel that has a section link beside it. */
const sectionWithLink = (page: Page) =>
  page
    .locator('[data-slot="navigation-menu-item"]')
    .filter({ has: page.locator('a[href] + button[data-nav-control]') })
    .first()

const openPanelLinks = (page: Page) =>
  page.locator('[data-slot="navigation-menu-content"]:visible a[href]')

/** Opens a panel from the keyboard, the pointer parked away from the header. */
const openPanel = async (trigger: Locator) => {
  const page = trigger.page()
  await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
  await page.waitForTimeout(300)
  await trigger.focus()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(openPanelLinks(page).first()).toBeVisible()
}

const pathOf = async (link: Locator) =>
  new URL((await link.getAttribute('href'))!, 'http://localhost').pathname

test.describe('the section link beside a menu panel', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')
    await page.waitForLoadState('networkidle')
    test.skip(
      (await sectionWithLink(page).count()) === 0,
      'No section with both a link and a panel: run `pnpm starter payload seed`.',
    )
  })

  test('closes the open panel when pressed', async ({ page }) => {
    const item = sectionWithLink(page)
    const trigger = item.locator('button[data-nav-control]')
    const link = item.locator('a[href]').first()
    const path = await pathOf(link)
    expect(path).not.toBe('/en')
    await openPanel(trigger)

    await link.click()

    await page.waitForURL((url) => url.pathname === path)
    await page.waitForLoadState('networkidle')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
  })

  test('closes the open panel when followed from the keyboard', async ({
    page,
  }) => {
    const item = sectionWithLink(page)
    const trigger = item.locator('button[data-nav-control]')
    const link = item.locator('a[href]').first()
    const path = await pathOf(link)
    await openPanel(trigger)

    await page.keyboard.press('Shift+Tab')
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')

    await page.waitForURL((url) => url.pathname === path)
    await page.waitForLoadState('networkidle')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
  })
})

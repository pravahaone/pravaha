import { expect, test, type Locator, type Page } from './fixtures/test'

/**
 * The header's menu behaves as a menu: a panel opens on a press and from
 * the keyboard, closes on a press outside it and on Escape, which gives
 * focus back to its control, and a link followed from a panel or the
 * drawer closes it, whether it goes to another page or to the page already
 * shown. The header stays mounted across a client navigation, so nothing
 * else would close it. The subject is the seeded header; a spec that finds
 * no panel skips naming `pnpm starter payload seed`.
 */

const DESKTOP = { height: 900, width: 1440 }
const MOBILE = { height: 844, width: 390 }

/** Far from the header, and over the page body rather than any control. */
const NEUTRAL = { x: 8, y: 700 }

const panelTrigger = (page: Page) =>
  page.locator('button[data-nav-control]').first()

/** The links of the panel that is open. */
const openPanelLinks = (page: Page) =>
  page.locator('[data-slot="navigation-menu-content"]:visible a[href]')

/**
 * Opens the first panel from the keyboard, with the pointer parked away
 * from the header, so hover neither opens nor closes it on the way.
 */
const openPanel = async (trigger: Locator) => {
  const page = trigger.page()
  await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
  await page.waitForTimeout(300)
  await trigger.focus()
  if ((await trigger.getAttribute('aria-expanded')) === 'true') {
    await page.keyboard.press('Enter')
  }
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
}

/**
 * Waits for the animations on a link and the panel round it to end. A press
 * on a link still moving is retried, and Playwright scrolls between tries,
 * so the press would land on a scrolled page, and the next page, at the top,
 * would put the trigger under the pointer, which opens the panel on hover.
 */
const settle = (link: Locator) =>
  link.evaluate((element) =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => {
          const target = (animation.effect as KeyframeEffect | null)?.target
          return (
            target instanceof Element &&
            (target.contains(element) || element.contains(target))
          )
        })
        .map((animation) => animation.finished),
    ),
  )

const drawerToggle = (page: Page) =>
  page.locator('button[aria-controls="mobile-nav"]')

/** Opens the drawer, pressing again only while it says it is closed. */
const openDrawer = async (page: Page) => {
  const toggle = drawerToggle(page)
  await expect(async () => {
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click()
    }
    await expect(toggle).toHaveAttribute('aria-expanded', 'true', {
      timeout: 1_000,
    })
  }).toPass({ timeout: 15_000 })
}

/** The path a link's address names, which the page reaches. */
const pathOf = async (link: Locator) =>
  new URL((await link.getAttribute('href'))!, 'http://localhost').pathname

test.describe('a menu panel', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')
    await page.waitForLoadState('networkidle')
    test.skip(
      (await page.locator('button[data-nav-control]').count()) === 0,
      'No menu panel: run `pnpm starter payload seed`.',
    )
  })

  test('opens on a press on its control', async ({ page }) => {
    const trigger = panelTrigger(page)

    await trigger.click()

    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(openPanelLinks(page).first()).toBeVisible()
  })

  for (const key of ['Enter', 'Space']) {
    test(`opens from the keyboard with ${key}`, async ({ page }) => {
      const trigger = panelTrigger(page)
      await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
      await trigger.focus()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')

      await page.keyboard.press(key)

      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(openPanelLinks(page).first()).toBeVisible()
    })
  }

  test('marks the page shown, and its section, after a link is followed', async ({
    page,
  }) => {
    const trigger = panelTrigger(page)
    await expect(trigger).not.toHaveAttribute('data-current')
    await openPanel(trigger)
    const link = openPanelLinks(page).first()
    const path = await pathOf(link)
    await settle(link)

    await link.click()

    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(trigger).toHaveAttribute('data-current', 'true')
    await openPanel(trigger)
    // Every link to the page is marked: a panel's call to action may repeat one.
    const marked = await page
      .locator('[data-slot="navigation-menu-content"]:visible a[aria-current]')
      .evaluateAll((links) => links.map((each) => each.getAttribute('href')))
    expect(new Set(marked)).toEqual(new Set([path]))
  })

  test('closes on a press outside it', async ({ page }) => {
    const trigger = panelTrigger(page)
    await openPanel(trigger)

    await page.mouse.click(NEUTRAL.x, NEUTRAL.y)

    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
  })

  test('closes on Escape and gives focus back to its control', async ({
    page,
  }) => {
    const trigger = panelTrigger(page)
    await openPanel(trigger)
    await openPanelLinks(page).first().focus()

    await page.keyboard.press('Escape')

    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
})

test.describe('a link in a menu panel', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')
    await page.waitForLoadState('networkidle')
    test.skip(
      (await page.locator('button[data-nav-control]').count()) === 0,
      'No menu panel: run `pnpm starter payload seed`.',
    )
  })

  test('closes the panel when it goes to another page', async ({ page }) => {
    const trigger = panelTrigger(page)
    await openPanel(trigger)
    const link = openPanelLinks(page).first()
    const path = await pathOf(link)
    expect(path).not.toBe('/en')

    await settle(link)
    await link.click()

    await page.waitForURL((url) => url.pathname === path)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
  })

  test('closes the panel when it goes to the page already shown', async ({
    page,
  }) => {
    await openPanel(panelTrigger(page))
    const href = (await openPanelLinks(page).first().getAttribute('href'))!
    const path = await pathOf(openPanelLinks(page).first())
    await page.goto(path)
    await page.waitForLoadState('networkidle')

    const trigger = panelTrigger(page)
    await openPanel(trigger)
    const same = openPanelLinks(page)
      .and(page.locator(`[href="${href}"]`))
      .first()
    await settle(same)
    await same.click()

    expect(new URL(page.url()).pathname).toBe(path)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(openPanelLinks(page)).toHaveCount(0)
  })
})

test.describe('a link in the phone drawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/en')
    await page.waitForLoadState('networkidle')
  })

  /**
   * The first link of the drawer's list outside its sections, which a press
   * reaches on every page with the same address; a section's links are
   * hidden until it is opened, and the cart's address follows the page.
   */
  const drawerLink = (page: Page) =>
    page.locator('#mobile-nav ul a[href]:not(details *):visible').first()

  test('closes the drawer when it goes to another page', async ({ page }) => {
    await openDrawer(page)
    const link = drawerLink(page)
    const path = await pathOf(link)

    await link.click()

    await page.waitForURL((url) => url.pathname === path)
    await expect(drawerToggle(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#mobile-nav')).toBeHidden()
  })

  test('closes the drawer when it goes to the page already shown', async ({
    page,
  }) => {
    await openDrawer(page)
    const href = (await drawerLink(page).getAttribute('href'))!
    const path = await pathOf(drawerLink(page))
    await page.goto(path)
    await page.waitForLoadState('networkidle')

    await openDrawer(page)
    await page
      .locator(`#mobile-nav ul a[href="${href}"]:not(details *):visible`)
      .first()
      .click()

    expect(new URL(page.url()).pathname).toBe(path)
    await expect(drawerToggle(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#mobile-nav')).toBeHidden()
  })
})

import pravaha from '@/pravaha.config'
import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test, type Locator, type Page } from './fixtures/test'

/**
 * The mega-menu header and the mobile drawer: one of the two at every width,
 * no horizontal scroll, keyboard reach, focus return, and the structure a
 * screen reader reads.
 *
 * The switch is at `xl` (1280px): `MegaMenu` is `hidden xl:block` and
 * `MobileNav` `xl:hidden`, a pairing the components keep, which makes
 * "exactly one of bar or drawer" an invariant.
 *
 * The subject is editorial, the header global's nav, and a fixture cannot
 * build a three-level nav without becoming a second seed, so a spec that
 * finds no panels skips naming `pnpm starter payload seed`. A skip is not a
 * pass: skipped in CI, the header is not covered.
 *
 * Hover opens a panel in these tests too, 120 ms after the pointer enters,
 * and closes it 220 ms after it leaves. Moving the mouse is not neutral
 * (`click()` moves it first), and the trigger toggles, so a sequence can end
 * opposite to the one meant: `openPanel` sets the state rather than assuming
 * it.
 */

const DESKTOP = { height: 900, width: 1440 }
const MOBILE = { height: 844, width: 390 }

/** The desktop nav list, shown only from `xl` (1280px). */
const desktopNav = (page: Page) => page.locator('nav ul').first()

/**
 * Panel triggers, by `data-nav-control`, the component's hook for the suite,
 * rather than `button[aria-expanded]` under `nav ul`: that list can be the
 * drawer's by DOM order, and the attribute matches any disclosure in the bar.
 */
const panelTriggers = (page: Page) => page.locator('button[data-nav-control]')

/** Far from the header, and over the page body rather than any control. */
const NEUTRAL = { x: 8, y: 700 }

/**
 * Open a nav panel without the mouse. `click()` moves the pointer and then
 * presses, and under load the gap can pass the 120 ms hover delay, so hover
 * opens the panel and the click toggles it shut. So the pointer is parked
 * away from the header, the 300 ms wait outlasts `MegaMenu`'s 220 ms
 * `closeDelay` (change them together), an open panel is closed, and Enter on
 * the focused trigger opens it. Closing is an action, not an assertion: a
 * panel opened from the keyboard gets no `mouseleave`, so it stays open
 * across a viewport change.
 */
const openPanel = async (trigger: Locator) => {
  const page = trigger.page()

  // Park the pointer so no hover intent is pending, then outlast the close timer.
  await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
  await page.waitForTimeout(300)

  await trigger.focus()

  // Close, not just check: see the docblock.
  if ((await trigger.getAttribute('aria-expanded')) === 'true') {
    await page.keyboard.press('Enter')
  }
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')

  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
}

const drawerToggle = (page: Page) =>
  page.locator('button[aria-controls="mobile-nav"]')

/**
 * Open the mobile drawer, tolerating a click lost to hydration: a production
 * build on a loaded runner can hydrate after Playwright clicks, and a click
 * before React attaches its handler is dropped while every actionability
 * check passes. A second click would close the drawer again, so the retry
 * clicks only while it reports itself closed.
 */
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

const hasHorizontalOverflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  )

test.describe('mega-menu header', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')
  })

  test('exactly ONE of bar or drawer at every width', async ({ page }) => {
    // `MegaMenu`'s `xl:block` and `MobileNav`'s `xl:hidden` must mirror each
    // other, or some width gets two navs or none. The sweep straddles 1280,
    // where an off-by-one in a breakpoint shows.
    for (const width of [360, 768, 1024, 1279, 1280, 1281, 1440, 1920]) {
      await page.setViewportSize({ height: 900, width })

      const barVisible = await desktopNav(page).isVisible()
      const drawerVisible = await drawerToggle(page).isVisible()

      expect(
        barVisible !== drawerVisible,
        `at ${width}px: bar=${barVisible} drawer=${drawerVisible}: exactly one must show`,
      ).toBe(true)
    }
  })

  test('NO horizontal scrollbar at any width', async ({ page }) => {
    // A full-width panel positioned against a narrower container overflows,
    // and the scrollbar is easy to miss at the bottom of the window.
    for (const width of [360, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ height: 900, width })

      expect(
        await hasHorizontalOverflow(page),
        `horizontal overflow at ${width}px`,
      ).toBe(false)
    }
  })

  test('NO horizontal scrollbar with a panel OPEN', async ({ page }) => {
    // The stricter half: an open panel is wider than its trigger.
    const trigger = panelTriggers(page).first()
    test.skip(
      (await panelTriggers(page).count()) === 0,
      '⚠️ No nav panels found: run `pnpm starter payload seed`. A skip is not a pass.',
    )

    for (const width of [1280, 1440, 1920]) {
      await page.setViewportSize({ height: 900, width })

      // `openPanel` closes first each time: the trigger toggles, and a panel
      // stays open across the width change.
      await openPanel(trigger)

      expect(
        await hasHorizontalOverflow(page),
        `horizontal overflow at ${width}px with a panel open`,
      ).toBe(false)
    }
  })

  test('a section with a link AND a panel has TWO tab stops', async ({
    page,
  }) => {
    // A section that both navigates and opens is two controls, a link and a
    // trigger, which is why the header is disclosures, not an ARIA menu.
    const triggers = await panelTriggers(page).count()
    test.skip(
      triggers === 0,
      '⚠️ No nav panels found: run `pnpm starter payload seed`.',
    )

    const trigger = panelTriggers(page).first()

    // Tab from the document start to the trigger; a link must come first.
    let sawLinkBeforeTrigger = false

    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')

      const focused = await page.evaluate(() => {
        const el = document.activeElement
        return {
          expanded: el?.getAttribute('aria-expanded'),
          tag: el?.tagName.toLowerCase() ?? '',
        }
      })

      if (focused.tag === 'button' && focused.expanded !== null) break
      if (focused.tag === 'a') sawLinkBeforeTrigger = true
    }

    expect(
      sawLinkBeforeTrigger,
      'a link should be reachable before the panel trigger',
    ).toBe(true)

    // Base UI's trigger names the bar's one shared popup in `aria-controls`
    // only while its item is active, so this comes after opening, from the
    // walk's focus on the trigger: opening before the walk would hand focus
    // to the trigger and cut the walk short.
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Enter')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const controls = await trigger.getAttribute('aria-controls')
    expect(
      controls,
      'the trigger must name the panel it controls while open',
    ).toBeTruthy()
    await expect(page.locator(`#${controls}`)).toBeVisible()
  })

  test('Escape closes a panel AND returns focus to the trigger', async ({
    page,
  }) => {
    // Focus return keeps a keyboard user from landing at the top of the
    // document, and a mouse never shows that it is missing.
    test.skip(
      (await panelTriggers(page).count()) === 0,
      '⚠️ No nav panels found: run `pnpm starter payload seed`.',
    )

    const trigger = panelTriggers(page).first()
    await openPanel(trigger)

    // Into the panel first: opening leaves focus on the trigger, so without
    // this "focus is on the trigger" holds whatever Escape does. Escape must
    // pull focus out of a subtree about to go, or it lands on `<body>`.
    await page.keyboard.press('Tab')
    await expect(
      trigger,
      'Tab should move focus INTO the panel, off the trigger',
    ).not.toBeFocused()

    await page.keyboard.press('Escape')

    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()
  })

  test('clicking outside closes an open panel', async ({ page }) => {
    test.skip(
      (await panelTriggers(page).count()) === 0,
      '⚠️ No nav panels found: run `pnpm starter payload seed`.',
    )

    const trigger = panelTriggers(page).first()
    await openPanel(trigger)

    // Far from the header, and on the page body rather than any control.
    await page.mouse.click(NEUTRAL.x, NEUTRAL.y)

    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  test('only ONE panel is open at a time', async ({ page }) => {
    const count = await panelTriggers(page).count()
    test.skip(
      count < 2,
      '⚠️ Needs at least two nav panels: run `pnpm starter payload seed`.',
    )

    const first = panelTriggers(page).nth(0)
    const second = panelTriggers(page).nth(1)

    await openPanel(first)
    await openPanel(second)
    await expect(
      first,
      'opening a second panel must close the first',
    ).toHaveAttribute('aria-expanded', 'false')
  })

  test('the nav is a real landmark, and panel headings are NOT headings', async ({
    page,
  }) => {
    // Asserted on the DOM, which a screen reader's rotor derives from, so it
    // runs in CI. Panel column headings look like headings but stay out of
    // the outline, or every page gains a panel's worth of them.
    await expect(page.getByRole('navigation').first()).toBeVisible()

    const headingsBefore = await page.getByRole('heading').count()

    const triggers = await panelTriggers(page).count()
    if (triggers > 0) {
      await openPanel(panelTriggers(page).first())

      expect(
        await page.getByRole('heading').count(),
        'an open panel must not add headings to the document outline',
      ).toBe(headingsBefore)
    }
  })

  test('decorative nav icons are hidden from assistive tech', async ({
    page,
  }) => {
    // Every `NavIcon` and badge is `aria-hidden`, or a screen reader reads an
    // icon's name inside a link's label. No exposed SVG is the invariant, not
    // a list of icon names.
    const exposedIcons = page.locator('nav svg:not([aria-hidden="true"])')

    expect(await exposedIcons.count()).toBe(0)
  })
})

test.describe('mobile drawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/en')
  })

  test('sections are <details>, so find-in-page can reach closed content', async ({
    page,
  }) => {
    // Find-in-page can reveal a closed `<details>`, which a script accordion
    // does not render. Find-in-page is not scriptable, so this asserts the
    // structure that gives it.
    await openDrawer(page)

    expect(
      await page.locator('#mobile-nav details').count(),
      'drawer sections must be <details> elements',
    ).toBeGreaterThan(0)
  })

  test('⚠️ ONE section open at a time, via the shared `name`', async ({
    page,
  }) => {
    // A shared `name` on the `<details>` makes the browser keep one section
    // open; losing the attribute shows no symptom but two open at once.
    const sections = page.locator('#mobile-nav details')

    await openDrawer(page)
    const count = await sections.count()
    test.skip(
      count < 2,
      '⚠️ Needs at least two drawer sections: run `pnpm starter payload seed`.',
    )

    await sections.nth(0).locator('summary').click()
    await expect(sections.nth(0)).toHaveAttribute('open', '')

    await sections.nth(1).locator('summary').click()
    await expect(sections.nth(1)).toHaveAttribute('open', '')
    await expect(
      sections.nth(0),
      'opening a second section must close the first',
    ).not.toHaveAttribute('open', '')
  })

  test('the drawer toggle reports its own state', async ({ page }) => {
    const toggle = drawerToggle(page)

    await expect(toggle).toHaveAttribute('aria-expanded', 'false')

    // Opened through the helper, which survives a click lost to hydration,
    // and closed with a bare click: the drawer opened, so hydration is done,
    // and the toggle is proven both ways.
    await openDrawer(page)
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  test('Tab stays in the open drawer and its toggle, both ways', async ({
    page,
  }) => {
    const toggle = drawerToggle(page)
    await openDrawer(page)
    // Opened by a pointer, so focus is set as a keyboard would have left it.
    await toggle.focus()

    // More presses than the closed drawer has controls, so it goes round.
    const controls = await page
      .locator('#mobile-nav :is(a[href], button, summary)')
      .count()
    const isHeld = () =>
      page.evaluate(() =>
        Boolean(
          document.activeElement?.closest(
            '#mobile-nav, [aria-controls="mobile-nav"]',
          ),
        ),
      )
    for (const key of ['Tab', 'Shift+Tab']) {
      let returned = false
      for (let press = 0; press <= controls + 1; press++) {
        await page.keyboard.press(key)
        expect(await isHeld(), `${key}, press ${press + 1}`).toBe(true)
        returned ||= await toggle.evaluate(
          (element) => element === document.activeElement,
        )
      }
      expect(returned, `${key} comes back to the toggle`).toBe(true)
      await toggle.focus()
    }

    // Closed, the page behind is reached again.
    await page.keyboard.press('Escape')
    await expect(toggle).toBeFocused()
    await page.keyboard.press('Tab')
    expect(await isHeld()).toBe(false)
  })

  test('no horizontal overflow with the drawer open', async ({ page }) => {
    await openDrawer(page)

    expect(await hasHorizontalOverflow(page)).toBe(false)
  })
})

/**
 * Opens a menu from its trigger, tolerating a click lost to hydration (see
 * `openDrawer`): clicked again only while the menu is closed, so a retry
 * never closes it.
 */
const openMenu = async (trigger: Locator) => {
  const menu = trigger.page().getByRole('menu')
  await expect(async () => {
    if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
      await trigger.click()
    }
    await expect(menu).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 15_000 })
  return menu
}

test.describe('the language and light or dark controls', () => {
  test('the language menu offers each language as a real link in its own name, one marked current', async ({
    page,
  }) => {
    /*
      The rows stay real links, so a press with a modifier opens a language
      in a new tab and the address is shareable; exactly one announces as
      the current one, which `aria-current` does on a link.
    */
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')

    const trigger = page.getByRole('button', { name: /^Language/ }).first()
    await expect(trigger).toHaveAccessibleName('Language English')
    const menu = await openMenu(trigger)

    const rows = menu.getByRole('menuitem')
    await expect(rows).toHaveCount(pravaha.site.locales.length)
    for (const [index, locale] of pravaha.site.locales.entries()) {
      const row = rows.nth(index)
      await expect(row).toHaveText(locale.label)
      await expect(row).toHaveAttribute('href', `/${locale.code}`)
      await expect(row).toHaveAttribute('hreflang', locale.code)
      await expect(row).toHaveAttribute('lang', locale.code)
    }
    await expect(menu.locator('a[aria-current="true"]')).toHaveCount(1)

    // Escape closes it and gives focus back to the trigger.
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('following a language changes the address alone: nothing is saved and no cookie is set', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')

    const writes: string[] = []
    page.on('request', (request) => {
      if (request.method() !== 'GET') writes.push(request.url())
    })

    const menu = await openMenu(
      page.getByRole('button', { name: /^Language/ }).first(),
    )
    await menu.locator('a[lang="es"]').click()

    await expect(page).toHaveURL(/\/es$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(page.getByRole('menu')).toBeHidden()
    expect(writes.filter((url) => url.includes('/api/'))).toEqual([])
    expect(
      (await page.context().cookies()).map(({ name }) => name),
    ).not.toContain('NEXT_LOCALE')
  })

  test('a signed-in member who follows a language keeps the account’s language', async ({
    context,
    page,
  }) => {
    /*
      The account's language is the language of its mail, changed on the
      account page alone: the header's switch moves the page and nothing
      else, with no toast offering to save it.
    */
    const auth = new AuthFixtures()
    try {
      const user = await auth.createUser()
      const payload = await getPayloadClient()
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { preferredLocale: 'en' } as never,
        overrideAccess: true,
      })
      await auth.signIn(context, user)
      await page.setViewportSize(DESKTOP)
      await page.goto('/en')

      const menu = await openMenu(
        page.getByRole('button', { name: /^Language/ }).first(),
      )
      await menu.locator('a[lang="es"]').click()
      await expect(page).toHaveURL(/\/es$/)

      await page.waitForTimeout(1_000)
      await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
      const stored = await payload.findByID({
        collection: 'users',
        depth: 0,
        id: user.id,
        overrideAccess: true,
      })
      expect((stored as { preferredLocale?: string }).preferredLocale).toBe(
        'en',
      )
    } finally {
      await auth.cleanup()
    }
  })

  test('the light or dark menu checks one of system, light and dark, and a choice applies at once and stays on the device', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')

    const menu = await openMenu(
      page.getByRole('button', { name: 'Theme' }).first(),
    )
    const rows = menu.getByRole('menuitemradio')
    await expect(rows).toHaveText(['System', 'Light', 'Dark'])
    await expect(menu.locator('[aria-checked="true"]')).toHaveCount(1)

    await rows.filter({ hasText: 'Dark' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })

  test('at 390 wide, the language menu in the drawer stays on the screen and scrolls inside itself', async ({
    page,
  }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/en')
    await openDrawer(page)

    const trigger = page
      .locator('#mobile-nav')
      .getByRole('button', { name: /^Language/ })
    const menu = await openMenu(trigger)

    const box = await menu.boundingBox()
    expect(box, 'the menu is drawn').not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(MOBILE.height)
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(MOBILE.width)
    // A list longer than the room left scrolls inside the menu.
    expect(
      await menu.evaluate((element) => getComputedStyle(element).overflowY),
    ).toBe('auto')
    expect(await hasHorizontalOverflow(page)).toBe(false)
  })
})

test.describe('the drawer’s search', () => {
  test('opens the command palette over the page, not the search page', async ({
    page,
  }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/en')
    await openDrawer(page)

    await page
      .locator('#mobile-nav')
      .getByRole('button', { name: 'Search', exact: true })
      .click()

    const palette = page.getByRole('dialog')
    await expect(palette).toBeVisible()
    await expect(page).toHaveURL(/\/en$/)
    // The drawer gives way to the palette rather than sitting under it.
    await expect(drawerToggle(page)).toHaveAttribute('aria-expanded', 'false')

    const input = palette.getByRole('combobox')
    await expect(input).toBeFocused()
    await input.fill('workshop')
    // The palette always offers the search page for the query typed.
    await expect(
      palette.getByRole('option', { name: /Advanced search for “workshop”/ }),
    ).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(palette).toBeHidden()
  })
})

test.describe('the header over a hero', () => {
  /** The bar's background as the browser paints it. */
  const barBackground = (page: Page) =>
    page
      .locator('[data-header]')
      .evaluate((bar) => getComputedStyle(bar).backgroundColor)

  test('sits transparent over the home page’s hero, which is pulled up under it, and turns opaque on hover', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en')
    // The seed's home page leads with a high-impact hero.
    const hero = page.locator('[data-header-overlay]').first()
    await expect(hero).toBeVisible()

    await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
    await expect.poll(() => barBackground(page)).toBe('rgba(0, 0, 0, 0)')

    // Pulled up by the height the header publishes (the notice above it
    // included), so the image starts at or above the bar and runs under it;
    // the height is published once the page has hydrated.
    await expect
      .poll(async () => {
        const bar = await page.locator('[data-header]').boundingBox()
        const top = await hero.boundingBox()
        return Boolean(
          bar &&
          top &&
          top.y <= bar.y &&
          top.y + top.height > bar.y + bar.height,
        )
      })
      .toBe(true)
    const pulled = await hero.evaluate((element) => ({
      height: getComputedStyle(document.documentElement).getPropertyValue(
        '--header-height',
      ),
      margin: getComputedStyle(element).marginTop,
    }))
    expect(pulled.margin).toBe(`-${pulled.height.trim()}`)

    await page.locator('[data-header]').hover()
    await expect.poll(() => barBackground(page)).not.toBe('rgba(0, 0, 0, 0)')
  })

  const CLEAR = 'rgba(0, 0, 0, 0)'

  test('is transparent again once a click on the logo is over, and opaque for the keyboard', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en/search')
    await page.locator('[data-logo]').click()
    await expect(page).toHaveURL(/\/en$/)
    await expect(page.locator('[data-header-overlay]').first()).toBeVisible()
    await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
    // The bar outlives the page, so the logo still has the focus.
    await expect(page.locator('[data-logo]')).toBeFocused()
    await expect.poll(() => barBackground(page)).toBe(CLEAR)

    await page.keyboard.press('Tab')
    await expect(page.locator('[data-header] :focus-visible')).toHaveCount(1)
    await expect.poll(() => barBackground(page)).not.toBe(CLEAR)
  })

  test('is opaque while a control of the bar is open, and transparent once it is closed', async ({
    context,
    page,
  }) => {
    const auth = new AuthFixtures()
    try {
      await auth.signIn(context, await auth.createUser())
      await page.setViewportSize(DESKTOP)
      await page.goto('/en')
      const bar = page.locator('[data-header]')
      for (const control of [
        bar.locator('button[data-nav-control]').first(),
        bar.getByRole('button', { name: 'Search', exact: true }),
        bar.getByRole('button', { name: /^Language/ }),
        bar.getByRole('button', { name: 'Theme' }),
        bar.getByRole('button', { name: /^Your account/ }),
      ]) {
        const name = await control.innerText()
        // By the attribute: an open palette hides the bar from the roles.
        const button = (await control.elementHandle())!
        const isOpen = async () =>
          (await button.getAttribute('aria-expanded')) === 'true'
        // Clicked again only while closed: see `openDrawer`.
        await expect(async () => {
          if (!(await isOpen())) await button.click({ timeout: 1_000 })
          expect(await isOpen(), name).toBe(true)
        }).toPass({ timeout: 15_000 })
        await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
        await expect.poll(() => barBackground(page), name).not.toBe(CLEAR)

        await page.mouse.click(NEUTRAL.x, NEUTRAL.y)
        await expect.poll(isOpen, name).toBe(false)
        await expect.poll(() => barBackground(page), name).toBe(CLEAR)
      }

      // Closed by its own button, which keeps the focus but not its ground.
      const section = bar.locator('button[data-nav-control]').first()
      await section.click()
      await expect(section).toHaveAttribute('aria-expanded', 'true')
      await section.click()
      await expect(section).toHaveAttribute('aria-expanded', 'false')
      await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
      await expect(section).toBeFocused()
      await expect.poll(() => barBackground(page)).toBe(CLEAR)
      await expect(section).toHaveCSS('background-color', CLEAR)
    } finally {
      await auth.cleanup()
    }
  })

  test('is opaque on a phone while the drawer is open', async ({ page }) => {
    await page.setViewportSize(MOBILE)
    await page.goto('/en')
    await openDrawer(page)
    await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
    await expect.poll(() => barBackground(page)).not.toBe(CLEAR)

    await drawerToggle(page).click()
    await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
    await expect.poll(() => barBackground(page)).toBe(CLEAR)
  })

  test('is an ordinary bar over a page without one', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto('/en/search')
    await expect(page.locator('[data-header-overlay]')).toHaveCount(0)
    await page.mouse.move(NEUTRAL.x, NEUTRAL.y)
    await expect.poll(() => barBackground(page)).not.toBe('rgba(0, 0, 0, 0)')
  })
})

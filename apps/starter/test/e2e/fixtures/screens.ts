import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { expect } from './test'

/** A phone and a desktop, the two widths every screen is held at. */
export const SIZES = [
  { height: 844, width: 390 },
  { height: 900, width: 1440 },
] as const

/**
 * How a screen is looked at: light and dark, and right to left. The
 * starter's languages are both left to right, and a new language adds a
 * value to the database's locale type, so the right-to-left look turns the
 * page's direction, as the layout does for a language marked `rtl`; the
 * words stay English.
 */
export const LOOKS = [
  { direction: 'ltr', name: 'light', scheme: 'light' },
  { direction: 'ltr', name: 'dark', scheme: 'dark' },
  { direction: 'rtl', name: 'right to left', scheme: 'light' },
] as const

export type Size = (typeof SIZES)[number]
export type Look = (typeof LOOKS)[number]

/** Every size in every look, named for a test's title or step. */
export const VIEWS = SIZES.flatMap((size) =>
  LOOKS.map((look) => ({
    look,
    name: `${size.width} wide, ${look.name}`,
    size,
  })),
)

/** Sets the page's size and color scheme; call before the page loads. */
export const dress = async (page: Page, size: Size, look: Look) => {
  await page.setViewportSize(size)
  await page.emulateMedia({ colorScheme: look.scheme })
}

/** Turns a loaded page to the look's direction; call after each load. */
export const turn = async (page: Page, look: Look) => {
  await page.evaluate((direction) => {
    document.documentElement.dir = direction
  }, look.direction)
}

/**
 * Holds the page as it stands to what every screen owes: nothing wider than
 * the page, and no serious or critical finding of axe's WCAG A and AA
 * rules, contrast in this color scheme among them. `except` names a rule
 * the caller cannot hold a state to, and says why where it is passed.
 */
export const expectSound = async (
  page: Page,
  where: string,
  { except = [] }: { except?: string[] } = {},
) => {
  const { page: width, widest } = await page.evaluate(() => ({
    page: document.documentElement.clientWidth,
    widest: document.documentElement.scrollWidth,
  }))
  expect(
    widest,
    `${where}: nothing is wider than the page`,
  ).toBeLessThanOrEqual(width)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .disableRules(except)
    .analyze()
  expect(
    violations
      .filter(({ impact }) => impact === 'serious' || impact === 'critical')
      .map(
        ({ help, id, nodes }) =>
          `${id}: ${help}\n${nodes
            .slice(0, 5)
            .map((node) => `    ${node.target.join(' ')}`)
            .join('\n')}`,
      ),
    `${where}: serious or critical accessibility findings`,
  ).toEqual([])
}

/**
 * Moves focus with Tab until `isThere` says it has arrived, as a keyboard
 * user does, and fails where it never does.
 */
export const tabTo = async (
  page: Page,
  isThere: () => Promise<boolean>,
  what: string,
) => {
  for (let presses = 0; presses < 40; presses += 1) {
    if (await isThere()) return
    await page.keyboard.press('Tab')
  }
  expect(await isThere(), `Tab reaches ${what}`).toBe(true)
}

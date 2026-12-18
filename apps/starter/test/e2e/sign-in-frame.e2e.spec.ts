import type { Page } from '@playwright/test'

import { getAuthViewPaths } from '@pravahaone/payload-profile/lib'

import { expect, test } from './fixtures/test'

const SIZES = [
  { height: 844, width: 390 },
  { height: 900, width: 1440 },
] as const

// Every sign-in view, then the pages a mailed link and the sign-in screen
// open.
const PATHS = [
  ...getAuthViewPaths().map((path) => `login/${path}`),
  'auth/error',
  'auth/sign-in-link',
  'auth/verify-email',
  'auth/two-factor-reset',
  'auth/add-email',
  'auth/revert-email',
  'auth/merge/confirm',
  'auth/delete-account/confirm',
  'auth/invitation',
  'auth/which-address',
]

/** Returns what is wider than the page, and what stays put when it scrolls. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    const pinned = [...document.querySelectorAll('body *')]
      .filter((element) => {
        const { position, visibility } = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        return (
          (position === 'fixed' || position === 'sticky') &&
          visibility !== 'hidden' &&
          box.width > 0 &&
          box.height > 0
        )
      })
      .map((element) => element.outerHTML.slice(0, 120))
    return { page: root.clientWidth, pinned, widest: root.scrollWidth }
  })

/** Returns whether the point at the middle of `selector` shows that element. */
const isUncovered = (page: Page, selector: string) =>
  page.evaluate((query) => {
    const element = document.querySelector(query)
    if (!element) return false
    const box = element.getBoundingClientRect()
    const top = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    )
    return (
      box.top >= 0 &&
      box.bottom <= window.innerHeight &&
      top !== null &&
      (element.contains(top) || top.contains(element))
    )
  }, selector)

/**
 * The frame of the sign-in pages: no site header or footer, the site's mark
 * above the form as the link home, the language control in reach, and
 * nothing that stays put on the screen, so a phone's keyboard covers no
 * control for good. The starter's languages are both left to right; the
 * right-to-left case turns the page's direction, as the layout does for a
 * language marked `rtl`.
 */
for (const size of SIZES) {
  for (const direction of ['ltr', 'rtl'] as const) {
    test(`every sign-in path fits the frame at ${size.width}, ${direction}`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      let framed = 0
      for (const path of PATHS) {
        await page.goto(`/en/${path}`)
        await page.waitForLoadState('networkidle')
        // A view with nothing to show a visitor sends them on.
        const landed = new URL(page.url()).pathname
        if (!/^\/en\/(?:login|auth)\//.test(landed)) continue
        framed += 1
        if (direction === 'rtl') {
          await page.evaluate(() => {
            document.documentElement.dir = 'rtl'
          })
        }

        await expect(page.getByRole('banner'), path).toHaveCount(0)
        await expect(page.getByRole('contentinfo'), path).toHaveCount(0)
        // The mark is the first link on the page, and it goes home.
        await expect(page.getByRole('link').first(), path).toHaveAttribute(
          'href',
          '/en',
        )
        await expect(
          page.getByRole('button', { name: /^Language/ }),
          path,
        ).toBeVisible()
        const { page: width, pinned, widest } = await measure(page)
        expect(widest, path).toBeLessThanOrEqual(width)
        expect(pinned, path).toEqual([])
      }
      expect(framed).toBeGreaterThan(12)
    })
  }
}

test.describe('the sign-in frame on a phone', () => {
  test.use({ viewport: { height: 844, width: 390 } })

  test('the longest form scrolls as a page, with the mark and the button in reach', async ({
    page,
  }) => {
    // A short phone: the sign-up form is taller than this and fits a tall
    // one whole.
    await page.setViewportSize({ height: 640, width: 390 })
    await page.goto('/en/login/sign-up')
    const submit = page.getByRole('button', { exact: true, name: 'Sign up' })
    await expect(submit).toBeVisible()
    const { page: width, widest } = await measure(page)
    expect(widest).toBeLessThanOrEqual(width)
    // The bot check's widget is never narrower than 300, and it stands in
    // the form.
    const form = await page
      .locator('form', { has: page.locator('#password') })
      .boundingBox()
    expect(form?.width).toBeGreaterThanOrEqual(300)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight > window.innerHeight,
      ),
    ).toBe(true)

    await page.mouse.wheel(0, 2000)
    await expect(page.getByRole('link').first()).not.toBeInViewport()
    await page.mouse.wheel(0, -2000)
    await expect(page.getByRole('link').first()).toBeInViewport()
  })

  test('a keyboard that takes half the screen covers neither the field nor the button', async ({
    page,
  }) => {
    // What is left of the screen above an open keyboard.
    await page.setViewportSize({ height: 350, width: 390 })
    await page.goto('/en/login/sign-up')
    await page.locator('#password').focus()
    await expect(page.locator('#password')).toBeInViewport({ ratio: 1 })
    expect(await isUncovered(page, '#password')).toBe(true)

    const submit = page.getByRole('button', { exact: true, name: 'Sign up' })
    await submit.focus()
    await expect(submit).toBeInViewport({ ratio: 1 })
    expect(
      await submit.evaluate((button) => {
        const box = button.getBoundingClientRect()
        const top = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2,
        )
        return top !== null && button.contains(top)
      }),
    ).toBe(true)
  })
})

for (const size of SIZES) {
  for (const direction of ['ltr', 'rtl'] as const) {
    test(`the mark goes home, and the keyboard alone changes the language, at ${size.width}, ${direction}`, async ({
      page,
    }) => {
      await page.setViewportSize(size)
      if (direction === 'rtl') {
        await page.addInitScript(() => {
          addEventListener('DOMContentLoaded', () => {
            document.documentElement.dir = 'rtl'
          })
        })
      }
      await page.goto('/en/login/sign-in')
      const language = page.getByRole('button', { name: /^Language/ })
      await expect(language).toBeVisible()
      // Tab reaches the control; no pointer is used.
      for (let presses = 0; presses < 40; presses += 1) {
        await page.keyboard.press('Tab')
        if (await language.evaluate((node) => node === document.activeElement))
          break
      }
      await expect(language).toBeFocused()
      await page.keyboard.press('Enter')
      const spanish = page.getByRole('menuitem', { name: 'Español' })
      await expect(spanish).toBeVisible()
      // The arrow keys move through a menu's rows.
      for (let presses = 0; presses < 12; presses += 1) {
        if (await spanish.evaluate((node) => node === document.activeElement))
          break
        await page.keyboard.press('ArrowDown')
      }
      await expect(spanish).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/es\/login\/sign-in$/)
      await expect(page.locator('html')).toHaveAttribute('lang', 'es')

      await page.getByRole('link').first().click()
      await expect(page).toHaveURL(/\/es$/)
    })
  }
}

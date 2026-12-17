import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The account pages' navigation on a phone: the generated `Collapsible`
 * names the current page, opens to the entries, and closes when one is
 * followed. At `xl` and wider the same entries stand beside the page.
 */
test.describe('account navigation', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { height: 844, width: 390 } })

    test('opens by press and by keyboard, and closes when a link is followed', async ({
      context,
      page,
    }) => {
      const user = await auth.createUser()
      await auth.signIn(context, user)
      await page.goto('/en/account')

      const trigger = page.locator('[data-slot=collapsible-trigger]', {
        hasText: 'Profile',
      })
      const links = page.locator('nav[data-slot=collapsible-content]')
      // A press before hydration is lost, so the first one is retried.
      await expect(async () => {
        if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
          await trigger.click()
        }
        await expect(trigger).toHaveAttribute('aria-expanded', 'true', {
          timeout: 1000,
        })
      }).toPass()
      await expect(links.getByRole('link', { name: 'Security' })).toBeVisible()

      // The trigger closes it again, and focus stays on the trigger.
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(links).toBeHidden()
      await expect(trigger).toBeFocused()

      // The keyboard opens it, and the first link is the next stop.
      await page.keyboard.press('Enter')
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Tab')
      await expect(links.getByRole('link').first()).toBeFocused()

      // Following a link closes it and names the new page.
      await links.getByRole('link', { name: 'Security' }).click()
      await expect(page).toHaveURL(/\/en\/account\/security$/)
      const moved = page.locator('[data-slot=collapsible-trigger]', {
        hasText: 'Security',
      })
      await expect(moved).toHaveAttribute('aria-expanded', 'false')
      await expect(links).toBeHidden()

      // Open, the list pushes the page down and nothing scrolls sideways.
      await moved.click()
      await expect(moved).toHaveAttribute('aria-expanded', 'true')
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true)
    })
  })

  test('stands beside the page on a wide screen', async ({ context, page }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.setViewportSize({ height: 900, width: 1440 })
    await page.goto('/en/account')

    const sidebar = page.getByRole('navigation', { name: 'Account settings' })
    await expect(
      sidebar.getByRole('link', { name: 'Profile' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(sidebar.getByRole('link', { name: 'Security' })).toBeVisible()
    await expect(
      page.locator('[data-slot=collapsible-trigger]', { hasText: 'Profile' }),
    ).toBeHidden()
  })
})

import { holdScripts } from './fixtures/hydration'
import { expect, test, type Page } from './fixtures/test'

/**
 * The seeded header has a notice a visitor can dismiss. The server draws
 * it and a script measures the header before the first paint, so the page
 * does not move when it hydrates. A second script hides the notice before
 * the first paint in a browser that has dismissed it.
 */

const notice = (page: Page) =>
  page.getByRole('region', { exact: true, name: 'Notice' })

// The home page's hero is pulled up under the bar by the header's measured
// height; the posts page has an ordinary bar.
for (const path of ['/en', '/en/posts']) {
  test(`nothing moves when ${path} hydrates`, async ({ page }) => {
    const release = await holdScripts(page)
    await page.goto(path, { waitUntil: 'commit' })
    const header = page.locator('header[data-header]')
    // The first thing in the page's own content, hero or not.
    const content = page.locator('header[data-header] ~ :not(script)').first()
    await expect(header).toBeVisible()
    await expect(notice(page)).toBeVisible()
    await expect(content).toBeVisible()
    const top = async () => ({
      content: (await content.boundingBox())!.y,
      header: (await header.boundingBox())!.y,
    })
    const before = await top()

    // The page's own code takes the scripts out once it has hydrated.
    release()
    await expect(page.locator('[data-site-notices] script')).toHaveCount(0)
    await expect(page.locator('header[data-header] + script')).toHaveCount(0)
    expect(await top()).toEqual(before)
  })
}

test('a dismissed notice is hidden before the page scripts run', async ({
  page,
}) => {
  await page.goto('/en/posts')
  // A press before hydration is lost, so it is tried until it has taken.
  await expect(async () => {
    if (await notice(page).isVisible())
      await notice(page).getByRole('button').click({ timeout: 1_000 })
    await expect(notice(page)).toHaveCount(0, { timeout: 1_000 })
  }).toPass({ timeout: 15_000 })

  // The page's own scripts arrive empty: the inline ones are all that run.
  await page.route('**/_next/static/chunks/**', (route) =>
    route.request().url().endsWith('.js')
      ? route.fulfill({ body: '', contentType: 'text/javascript' })
      : route.continue(),
  )
  await page.goto('/en/posts')
  await expect(page.locator('header[data-header]')).toBeVisible()
  await expect(notice(page)).toBeHidden()
})

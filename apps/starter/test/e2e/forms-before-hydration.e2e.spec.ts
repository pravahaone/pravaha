import { holdScripts } from './fixtures/hydration'
import { expect, test, type Page } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * A form the browser sends before the page hydrates puts none of its fields
 * in the address. The forms the site draws post to their own page, which
 * answers with the same page. better-auth-ui's screens name no `method`, and
 * the site layout's first script stops the browser sending them. What a
 * visitor typed into a form of ours before then is kept when the page runs.
 */

const SECRET = 'not-in-the-address-1'

/** Waits for a request that carries the secret in its address, or none. */
const leaks = (page: Page) =>
  page
    .waitForRequest((request) => request.url().includes(SECRET), {
      timeout: 3_000,
    })
    .then(
      () => true,
      () => false,
    )

test.describe('with no script at all', () => {
  test.use({ javaScriptEnabled: false })

  test('the contact form posts to its own page', async ({ page }) => {
    await page.goto('/en/contact')
    await page.getByLabel('Full Name').fill('A Visitor')
    await page.getByLabel('Email').fill('visitor@example.com')
    await page.getByLabel('Message').fill(SECRET)

    const sent = page.waitForRequest((request) => request.isNavigationRequest())
    const leaked = leaks(page)
    await page.getByRole('button', { name: 'Submit' }).click()

    const request = await sent
    expect(request.method()).toBe('POST')
    expect(new URL(request.url()).search).toBe('')
    expect(await leaked).toBe(false)
    await expect(page.getByLabel('Message')).toBeVisible()
  })
})

test.describe('before the page scripts load', () => {
  test('the sign-in screen is not sent by the browser', async ({ page }) => {
    // The page's own scripts arrive empty: the page stays as the server
    // drew it, its inline scripts the only ones that run.
    await page.route('**/_next/static/chunks/**', (route) =>
      route.request().url().endsWith('.js')
        ? route.fulfill({ body: '', contentType: 'text/javascript' })
        : route.continue(),
    )
    await page.goto('/en/login/sign-in')
    await page.locator('#email').fill('visitor@example.com')
    await page.locator('#password').fill(SECRET)

    const leaked = leaks(page)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    expect(await leaked).toBe(false)
    await expect(page).toHaveURL(/\/en\/login\/sign-in$/)
  })
})

test.describe('filled before the page scripts ran', () => {
  test('the sign-up by emailed link keeps the address', async ({ page }) => {
    await stubTurnstile(page)
    const release = await holdScripts(page)
    await page.goto('/en/login/link-sign-up', { waitUntil: 'commit' })
    const address = page.getByRole('textbox', { name: 'Email' })
    await address.fill('early@example.com')
    release()

    // The button is held while the form knows of no address.
    await expect(
      page.getByRole('button', {
        name: 'Email me a sign-up link',
        exact: true,
      }),
    ).toBeEnabled()
    await expect(address).toHaveValue('early@example.com')
  })
})

test.describe('once the page has loaded', () => {
  test('the sign-in screen sends its request itself', async ({ page }) => {
    await page.goto('/en/login/sign-in')
    await page.waitForLoadState('networkidle')
    await page.locator('#email').fill('nobody-here@example.com')
    await page.locator('#password').fill(SECRET)

    const leaked = leaks(page)
    const answered = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/sign-in/email'),
    )
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    expect((await answered).request().method()).toBe('POST')
    expect(await leaked).toBe(false)
    await expect(page).toHaveURL(/\/en\/login\/sign-in$/)
  })
})

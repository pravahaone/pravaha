import { AuthFixtures, freshEmail, throttleSignIn } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * Drives the real sign-in screens: typing into fields, clicking the buttons,
 * and landing signed in. The screens are better-auth-ui's views under
 * `/<locale>/login/<view>`, configured by profile's `AuthUIView`.
 *
 * Every other authenticated spec signs in through `AuthFixtures.signIn`,
 * which posts to `/api/auth/sign-in/email` directly, so a spec about a page
 * fails when that page breaks rather than when a screen is restyled. The
 * screens themselves are driven only here: no fixture shortcut for the step
 * under test, every field typed into and every button clicked.
 *
 * Each submission is a real sign-in request from the browser, which the
 * fixture's throttle sees only when `throttleSignIn()` counts it first.
 *
 * Passkeys are `passkey.e2e.spec.ts`'s, over a virtual authenticator.
 */
test.describe('the sign-in screens', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('typing real credentials into the real form signs a member in', async ({
    page,
  }) => {
    const user = await auth.createUser()

    // `?redirectTo=` is where a successful sign-in lands; without it the
    // default is the locale home, which would prove nothing about whether
    // the session took.
    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')

    // `#email` and `#password` by id: `getByLabel('Password')` would also
    // match the "Show password" button.
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(user.password)

    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    // 20s: a first hit on `/account` compiles it under `next dev`; the
    // production build has no such step, so the bound costs nothing there.
    await expect(page).toHaveURL(/\/en\/account$/, { timeout: 20_000 })
    await expect(page.getByText('Your details')).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      page.locator('#account-emails').getByText(user.email),
    ).toBeVisible()
  })

  test('a `?redirectTo=` with a query of its own lands with the query', async ({
    page,
  }) => {
    const user = await auth.createUser()

    // As the donate page sends a visitor to sign in, with what they chose.
    await page.goto(
      `/en/login/sign-in?redirectTo=${encodeURIComponent('/en/account?from=donate')}`,
    )
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(user.password)

    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    await expect(page).toHaveURL(/\/en\/account\?from=donate$/, {
      timeout: 20_000,
    })
  })

  test('a `?redirectTo=` off the site lands on the site instead', async ({
    baseURL,
    page,
  }) => {
    const user = await auth.createUser()

    await page.goto(
      `/en/login/sign-in?redirectTo=${encodeURIComponent('https://evil.example/x')}`,
    )
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(user.password)

    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    await expect(page).not.toHaveURL(/\/login\/sign-in/, { timeout: 20_000 })
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin)
  })

  test('a wrong password shows an error, not a silent failure', async ({
    page,
  }) => {
    const user = await auth.createUser()

    await page.goto('/en/login/sign-in')
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill('not-the-right-password')

    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    // The form reports a refused sign-in in itself, worded by the server, and keeps what was typed; a silent failure
    // would leave nothing there.
    await expect(
      page
        .locator('form')
        .getByRole('alert')
        .getByText('Invalid email or password'),
    ).toBeVisible()
    await expect(page.locator('#password')).toHaveValue(
      'not-the-right-password',
    )

    // And still on the sign-in screen: a refused sign-in never navigates.
    await expect(page).toHaveURL(/\/en\/login\/sign-in$/)
  })

  test('the sign-up form asks for names and the terms', async ({ page }) => {
    // Sign-up is the one screen with the captcha; where a site key is built
    // in, the widget needs its stand-in to hand the form a token.
    await stubTurnstile(page)
    await page.goto('/en/login/sign-up')

    const form = page.locator('form')
    await expect(form.getByLabel('First name')).toBeVisible()
    await expect(form.getByLabel('Last name')).toBeVisible()
    // better-auth-ui's copies keep the username plugin (its two-factor item
    // pulls it in); nothing installs it, so no sign-up asks for a handle.
    await expect(form.getByLabel('Username')).toHaveCount(0)
    // The library's magic link and email code buttons are not offered:
    // sign-up by link is profile's own control, which holds no second tick.
    await expect(page.getByText('Continue with Magic Link')).toHaveCount(0)
    await expect(page.getByText('Continue with Email Code')).toHaveCount(0)

    // The terms box is required: unticked, the form refuses to submit.
    const email = freshEmail()
    await page.locator('#email').fill(email)
    await page.locator('#password').fill('a-long-enough-password-9')

    // The link sign-up below the form reads the same tick: unticked, it
    // sends nothing and says what is missing.
    const linkRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/sign-in/magic-link')) {
        linkRequests.push(request.url())
      }
    })
    await page.getByRole('textbox', { name: 'Email' }).last().fill(email)
    await page
      .getByRole('button', { name: 'Email me a sign-up link', exact: true })
      .click()
    await expect(
      page.locator('[data-slot=field-error]', {
        hasText: 'This field is required',
      }),
    ).toBeVisible()
    expect(linkRequests).toHaveLength(0)

    await page.getByRole('button', { name: 'Sign up', exact: true }).click()
    await expect(page).toHaveURL(/\/en\/login\/sign-up$/)

    const payload = await getPayloadClient()
    const before = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
    expect(before.totalDocs, 'no account without the terms ticked').toBe(0)

    // Ticked, it goes through, and the account starts with the address's
    // local part as its name (`getSignUpNameFallback`).
    // By role: Base UI's checkbox is a `span` beside a hidden native input
    // that carries the same label.
    await page
      .getByRole('checkbox', { name: /I am at least 16 years old and accept/ })
      .check()
    await page.getByRole('button', { name: 'Sign up', exact: true }).click()
    await expect
      .poll(
        async () =>
          (
            await payload.find({
              collection: 'users',
              overrideAccess: true,
              where: { email: { equals: email } },
            })
          ).docs[0]?.name,
        { timeout: 15_000 },
      )
      .toBe(email.split('@')[0])

    // Not created by the fixture, so removed here, as its own cleanup does.
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })

  test('a two-factor account is asked for its code, and the code signs it in', async ({
    browser,
    page,
  }) => {
    const user = await auth.createUser()
    const setup = await browser.newContext()
    await auth.signIn(setup, user)
    const { secret } = await auth.enableTotp(setup, user)
    await setup.close()

    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(user.password)
    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    // A correct password alone does not sign in: the challenge comes first.
    await expect(page).toHaveURL(/\/en\/login\/two-factor/)
    // Better Auth allows three `/two-factor/*` requests in ten seconds from
    // one address, and parallel workers share it: a refusal for that is
    // waited out and the code given again, never taken as the answer.
    const code = page.locator('input[autocomplete="one-time-code"]').first()
    const account = /\/en\/account$/
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const verified = page.waitForResponse((response) =>
        response.url().includes('/two-factor/verify-totp'),
      )
      await code.fill('')
      await code.fill(await auth.totpCode(secret))
      if ((await verified).status() !== 429) break
      await page.waitForTimeout(11_000)
    }

    await expect(page).toHaveURL(account, { timeout: 20_000 })
    await expect(page.getByText('Your details')).toBeVisible({
      timeout: 20_000,
    })
  })
})

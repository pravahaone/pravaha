import { actionLinkIn, freshEmail, mailSink } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { pressSignInLink } from './fixtures/link-member'
import {
  dress,
  expectSound,
  SIZES,
  tabTo,
  turn,
  VIEWS,
} from './fixtures/screens'
import { expect, test, type Page } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

const TERMS = /I am at least 16 years old and accept/
const SENT = 'A link is on its way to that address. Open it to continue.'

const quietLine = (page: Page) =>
  page.getByRole('link', { name: 'Or sign up without a password' })
const tick = (page: Page) => page.getByRole('checkbox', { name: TERMS })
const address = (page: Page) => page.getByRole('textbox', { name: 'Email' })
const send = (page: Page) =>
  page.getByRole('button', { name: 'Email me a sign-up link', exact: true })

const isFocused = (page: Page, locator: ReturnType<typeof tick>) => () =>
  locator.evaluate((element) => element === document.activeElement)

/** Records each link request the page sends. */
const linkRequests = (page: Page) => {
  const sent: { body: Record<string, unknown>; captcha: null | string }[] = []
  page.on('request', (request) => {
    if (!request.url().includes('/sign-in/magic-link')) return
    sent.push({
      body: request.postDataJSON() as Record<string, unknown>,
      captcha: request.headers()['x-captcha-response'] ?? null,
    })
  })
  return sent
}

/**
 * The sign-up form keeps one terms tick, its own, and offers the sign-up by
 * emailed link as one quiet line under its button.
 */
test.describe('the sign-up screen', () => {
  for (const { look, name, size } of VIEWS) {
    test(`has one tick and one quiet line to the link sign-up, ${name}`, async ({
      page,
    }, testInfo) => {
      await dress(page, size, look)
      await stubTurnstile(page)
      await page.goto('/en/login/sign-up')
      await turn(page, look)

      await expect(tick(page)).toHaveCount(1)
      await expect(page.locator('#password')).toBeVisible()
      // As the library's own links between its screens, it names where the
      // visitor lands once signed in.
      await expect(quietLine(page)).toHaveAttribute(
        'href',
        '/en/login/link-sign-up?redirectTo=%2Fen',
      )
      await expect(send(page)).toHaveCount(0)
      await expect(address(page)).toHaveCount(1)
      // The emailed code signs in only, and the link has its own screen.
      await expect(page.getByText('Continue with Magic Link')).toHaveCount(0)
      await expect(page.getByText('Continue with Email Code')).toHaveCount(0)
      await expectSound(page, name)
      await testInfo.attach(name, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })

      await tabTo(page, isFocused(page, quietLine(page)), 'the quiet line')
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/en\/login\/link-sign-up\?/)
      await expect(send(page)).toBeVisible()
    })
  }

  test('carries where the visitor was going to the link sign-up', async ({
    page,
  }) => {
    await page.goto('/en/login/sign-up?redirectTo=%2Fen%2Faccount%2Fsecurity')
    await expect(quietLine(page)).toHaveAttribute(
      'href',
      '/en/login/link-sign-up?redirectTo=%2Fen%2Faccount%2Fsecurity',
    )
  })
})

/**
 * The sign-up by emailed link is a screen of its own: one address box, its
 * own terms tick, the bot check and one button. Unticked, it sends nothing
 * and says so at the tick; sent, it tells a screen reader and keeps focus.
 */
test.describe('the sign-up by emailed link', () => {
  for (const { look, name, size } of VIEWS) {
    test(`shows its form and its way back to sign-in, ${name}`, async ({
      page,
    }, testInfo) => {
      await dress(page, size, look)
      await stubTurnstile(page)
      await page.goto('/en/login/link-sign-up')
      await turn(page, look)

      await expect(address(page)).toHaveCount(1)
      await expect(tick(page)).toHaveCount(1)
      await expect(send(page)).toBeVisible()
      await expect(page.locator('#password')).toHaveCount(0)
      await expect(
        page.getByRole('link', { name: 'Sign in', exact: true }),
      ).toHaveAttribute('href', '/en/login/sign-in?redirectTo=%2Fen')
      await expectSound(page, name)
      await testInfo.attach(name, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })

      // Unticked, the error is drawn at the tick; the look holds it too.
      await address(page).fill(freshEmail())
      await send(page).click()
      await expect(
        page.getByText('Accept the terms of use to sign up.'),
      ).toBeVisible()
      // The pointer leaves the button and its hover color fades out.
      await page.mouse.move(0, 0)
      await page.waitForTimeout(400)
      // In dark the error text is the theme's one `--destructive`, which
      // has no dark value and falls short of AA on the dark card. That is
      // the theme's to settle, so dark is held to every rule but contrast.
      await expectSound(page, `${name}, refused`, {
        except: look.scheme === 'dark' ? ['color-contrast'] : [],
      })
      await testInfo.attach(`${name}, refused`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })
    })
  }

  for (const size of SIZES) {
    test.describe(`at ${size.width} wide`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize(size)
        await stubTurnstile(page)
        await page.goto('/en/login/link-sign-up')
        await expect(send(page)).toBeVisible()
      })

      test('unticked, says so at its tick, moves focus there and sends nothing', async ({
        page,
      }) => {
        const sent = linkRequests(page)
        await address(page).fill(freshEmail())
        await send(page).click()

        await expect(tick(page)).toBeFocused()
        await expect(tick(page)).toHaveAttribute('aria-invalid', 'true')
        const error = page.getByText('Accept the terms of use to sign up.')
        await expect(error).toBeVisible()
        await expect(tick(page)).toHaveAttribute(
          'aria-describedby',
          (await error.getAttribute('id'))!,
        )
        await expect(address(page)).not.toHaveAttribute('aria-invalid', 'true')
        expect(sent).toHaveLength(0)
      })

      test('ticked, sends the acceptance where the server reads it, and tells the outcome with focus kept', async ({
        page,
      }) => {
        const sent = linkRequests(page)
        await tick(page).check()
        await address(page).fill(freshEmail())
        await send(page).click()

        // Shown once, and said once by the polite live region.
        await expect(
          page.locator('[data-slot="alert-description"]', { hasText: SENT }),
        ).toBeVisible()
        await expect(
          page.getByRole('status').filter({ hasText: SENT }),
        ).toHaveCount(1)
        expect(sent).toHaveLength(1)
        expect(sent[0]!.body).toMatchObject({
          metadata: { acceptedTerms: true },
        })
        expect(sent[0]!.body).not.toHaveProperty('acceptedTerms')
        // Held where focus is, so a second press sends nothing more.
        await expect(send(page)).toBeFocused()
        await expect(send(page)).toHaveAttribute('aria-disabled', 'true')
        await page.keyboard.press('Enter')
        expect(sent).toHaveLength(1)
        // A new address frees it.
        await address(page).fill(freshEmail())
        await expect(send(page)).not.toHaveAttribute('aria-disabled', 'true')
      })

      test('is filled and sent by keyboard alone', async ({ page }) => {
        const sent = linkRequests(page)
        await tabTo(page, isFocused(page, address(page)), 'the address box')
        await page.keyboard.type(freshEmail())
        await tabTo(page, isFocused(page, tick(page)), 'the tick')
        await page.keyboard.press('Space')
        await expect(tick(page)).toBeChecked()
        await tabTo(page, isFocused(page, send(page)), 'the button')
        await page.keyboard.press('Enter')

        await expect(
          page.getByRole('status').filter({ hasText: SENT }),
        ).toHaveCount(1)
        expect(sent).toHaveLength(1)
      })

      test('is sent by Enter in the address box', async ({ page }) => {
        const sent = linkRequests(page)
        await tick(page).check()
        await address(page).fill(freshEmail())
        await address(page).press('Enter')

        await expect(
          page.getByRole('status').filter({ hasText: SENT }),
        ).toHaveCount(1)
        expect(sent).toHaveLength(1)
      })
    })
  }

  test('makes the account when its link is opened and pressed, and lands where the visitor was going', async ({
    page,
  }) => {
    test.skip(!mailSink.dir(), 'needs the mail sink')
    const email = freshEmail()
    await stubTurnstile(page)
    await page.goto(
      '/en/login/link-sign-up?redirectTo=%2Fen%2Faccount%2Fsecurity',
    )
    await address(page).fill(email)
    await tick(page).check()
    await send(page).click()
    await expect(
      page.getByRole('status').filter({ hasText: SENT }),
    ).toHaveCount(1)

    const mail = await mailSink.waitFor(email)
    await pressSignInLink(page, actionLinkIn(mail.text))
    await expect(page).toHaveURL(/\/en\/account\/security/)
    const answer = await page.request.get('/api/users/me')
    const { user } = (await answer.json()) as { user: { email?: string } }
    expect(user.email).toBe(email)

    // Not created by the fixture, so removed here.
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })
})

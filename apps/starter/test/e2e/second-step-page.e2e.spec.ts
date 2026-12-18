import type { BrowserContext, Page, TestInfo } from '@playwright/test'

import { AuthFixtures, throttleSignIn, type TestUser } from './fixtures/auth'
import { addAuthenticator, addPasskey } from './fixtures/passkey'
import {
  dress,
  expectSound,
  SIZES,
  tabTo,
  turn,
  VIEWS,
} from './fixtures/screens'
import { expect, test } from './fixtures/test'

const passkeyButton = (page: Page) =>
  page.getByRole('button', { name: /passkey/i })
const codeBox = (page: Page) =>
  page.locator('input[autocomplete="one-time-code"]')
const backupSwitch = (page: Page) =>
  page.getByRole('button', { name: 'Use a backup code' })
const emailedSwitch = (page: Page) =>
  page.getByRole('button', { name: 'Use a code we send you' })
const lostIt = (page: Page) =>
  page.getByRole('button', { name: 'I cannot use any of these' })

type Offered = { app: boolean; passkey: boolean }

/** Holds the second-step page to what the server offers this account. */
const expectOffered = async (page: Page, { app, passkey }: Offered) => {
  await expect(lostIt(page)).toBeVisible()
  await expect(passkeyButton(page)).toHaveCount(passkey ? 1 : 0)
  await expect(codeBox(page)).toHaveCount(app ? 1 : 0)
  await expect(backupSwitch(page)).toHaveCount(app ? 1 : 0)
  // No code is sent to an account with a passkey or an app.
  await expect(emailedSwitch(page)).toHaveCount(0)
  if (!app) {
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await expect(page.getByRole('checkbox')).toHaveCount(0)
  }
  if (app && passkey) {
    const [first, second] = await Promise.all([
      passkeyButton(page).boundingBox(),
      codeBox(page).boundingBox(),
    ])
    expect(first!.y).toBeLessThan(second!.y)
  }
}

/**
 * The second-step page draws what the server says the pending sign-in may
 * finish with, and nothing else: a passkey account sees its passkey alone,
 * an app account its code box and the backup switch, an account with both
 * the passkey first. It asks the server on every load, so a reload and a
 * new tab show the same. Each account is held at both widths, in light and
 * dark and right to left, and finishes by keyboard.
 */
test.describe('the second-step page', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  /** Signs out, then signs in by password as far as the second step. */
  const reachSecondStep = async (
    context: BrowserContext,
    page: Page,
    member: TestUser,
  ) => {
    await context.clearCookies()
    await page.goto('/en/login/sign-in?redirectTo=%2Fen%2Faccount')
    await page.locator('#email').fill(member.email)
    await page.locator('#password').fill(member.password)
    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(/\/en\/login\/two-factor/)
    await expect(lostIt(page)).toBeVisible()
  }

  /** The page in every size and look, each after a fresh load. */
  const expectInEveryView = async (
    page: Page,
    offered: Offered,
    testInfo: TestInfo,
  ) => {
    for (const { look, name, size } of VIEWS) {
      await test.step(name, async () => {
        await dress(page, size, look)
        await page.reload()
        await turn(page, look)
        await expectOffered(page, offered)
        await expectSound(page, name)
        await testInfo.attach(name, {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        })
      })
    }
    await dress(page, VIEWS[0]!.size, VIEWS[0]!.look)
    await page.reload()
  }

  /** A tab that never saw the sign-in's answer shows the same. */
  const expectInNewTab = async (context: BrowserContext, offered: Offered) => {
    const tab = await context.newPage()
    await tab.goto('/en/login/two-factor')
    await expectOffered(tab, offered)
    await tab.close()
  }

  test('shows an app account its code box and the backup switch, and the code signs in by keyboard', async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    const member = await auth.createUser()
    await auth.signIn(context, member)
    const { secret } = await auth.enableTotp(context, member)
    await reachSecondStep(context, page, member)

    await expectInEveryView(page, { app: true, passkey: false }, testInfo)
    await expectInNewTab(context, { app: true, passkey: false })

    await expectOffered(page, { app: true, passkey: false })
    await tabTo(
      page,
      () => codeBox(page).evaluate((box) => box === document.activeElement),
      'the code box',
    )
    await page.keyboard.type(await auth.totpCode(secret))
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/en\/account/, { timeout: 20_000 })
  })

  test('shows a passkey account its passkey alone, and the passkey signs in by keyboard', async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    await addAuthenticator(context, page)
    const member = await auth.createUser()
    await auth.signIn(context, member)
    await addPasskey(page)
    await reachSecondStep(context, page, member)

    await expectInEveryView(page, { app: false, passkey: true }, testInfo)
    await expectInNewTab(context, { app: false, passkey: true })

    await expectOffered(page, { app: false, passkey: true })
    await tabTo(
      page,
      () =>
        passkeyButton(page).evaluate(
          (button) => button === document.activeElement,
        ),
      'the passkey button',
    )
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/en\/account/, { timeout: 20_000 })
  })

  test('shows an account with both its passkey first, then the app', async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(180_000)
    await addAuthenticator(context, page)
    const member = await auth.createUser()
    await auth.signIn(context, member)
    await addPasskey(page)
    await auth.enableTotp(context, member)
    await reachSecondStep(context, page, member)

    await expectInEveryView(page, { app: true, passkey: true }, testInfo)
    await expectInNewTab(context, { app: true, passkey: true })

    // Tab meets the passkey before the code box.
    await expectOffered(page, { app: true, passkey: true })
    await tabTo(
      page,
      () =>
        passkeyButton(page).evaluate(
          (button) => button === document.activeElement,
        ),
      'the passkey button',
    )
    expect(
      await codeBox(page).evaluate((box) => box === document.activeElement),
    ).toBe(false)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/en\/account/, { timeout: 20_000 })
  })

  test('draws the code box and the way out where the server cannot be asked, and the code still signs in', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)
    const { secret } = await auth.enableTotp(context, member)
    await reachSecondStep(context, page, member)

    // Refused, as a rate limit would.
    await page.route('**/api/auth/two-factor/methods', (route) =>
      route.fulfill({ status: 429 }),
    )
    for (const size of SIZES) {
      await page.setViewportSize(size)
      await page.reload()
      await expect(codeBox(page)).toBeVisible()
      await expect(lostIt(page)).toBeVisible()
      await expectSound(page, `${size.width} wide, the server not reached`)
    }

    await codeBox(page).focus()
    await page.keyboard.type(await auth.totpCode(secret))
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/en\/account/, { timeout: 20_000 })
  })

  test('sends a browser with no sign-in pending to the sign-in screen', async ({
    page,
  }) => {
    await page.goto(
      '/en/login/two-factor?redirectTo=%2Fen%2Faccount%2Fsecurity',
    )
    await expect(page).toHaveURL(
      /\/en\/login\/sign-in\?redirectTo=%2Fen%2Faccount%2Fsecurity/,
    )
    await expect(page.locator('#password')).toBeVisible()
  })
})

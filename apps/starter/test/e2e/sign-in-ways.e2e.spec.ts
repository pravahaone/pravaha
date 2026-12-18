import { AuthFixtures, freshEmail, mailSink } from './fixtures/auth'
import { joinByLink } from './fixtures/link-member'
import { dress, expectSound, tabTo, turn, VIEWS } from './fixtures/screens'
import { expect, test, type Page } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * The screens of a site that turned a way in off (`signIn` in the profile
 * plugin's options). Which screens exist is settled when the site is built,
 * and the starter turns none off, so a run on its own build leaves these out.
 * They run against a build whose `profilePlugin({ signIn })` has the ways
 * named in `E2E_SIGN_IN_OFF` off (`emailCode,passkey`, or `password`),
 * while the fixtures' own Payload keeps every way: they make their accounts
 * with a password.
 */
const OFF = (process.env.E2E_SIGN_IN_OFF ?? '').split(',').filter(Boolean)
const isBuiltWithout = (...ways: string[]) =>
  OFF.length === ways.length && ways.every((way) => OFF.includes(way))

const address = (page: Page) => page.getByRole('textbox', { name: 'Email' })
const isFocused = (page: Page, locator: ReturnType<Page['getByRole']>) => () =>
  locator.evaluate((element) => element === document.activeElement)

// The Security tab's other parts (the session list, the link to closing
// the account, a switch's name) do not pass these rules with every way in
// on either; the scan here holds everything else.
const TAB_AS_IT_IS = {
  except: [
    'aria-required-children',
    'color-contrast',
    'label-content-name-mismatch',
  ],
}

const attach = async (
  page: Page,
  testInfo: { attach: (name: string, options: object) => Promise<void> },
  name: string,
) =>
  testInfo.attach(name, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  })

test.describe('a site with the emailed code and the passkey off', () => {
  test.skip(
    !isBuiltWithout('emailCode', 'passkey'),
    'needs a build with signIn.emailCode and signIn.passkey off',
  )

  for (const { look, name, size } of VIEWS) {
    test(`offers the password and the emailed link alone to sign in, ${name}`, async ({
      page,
    }, testInfo) => {
      await dress(page, size, look)
      await page.goto('/en/login/sign-in')
      await turn(page, look)

      await expect(page.locator('#password')).toBeVisible()
      const link = page.getByRole('link', { name: 'Continue with Magic Link' })
      await expect(link).toBeVisible()
      await expect(page.getByText('Continue with Email Code')).toHaveCount(0)
      await expect(page.getByText(/passkey/i)).toHaveCount(0)
      await expectSound(page, name)
      await attach(page, testInfo, name)

      await tabTo(page, isFocused(page, link), 'the emailed link')
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/en\/login\/magic-link/)
      await expect(page.getByText('Continue with Email Code')).toHaveCount(0)
      await expect(page.getByText(/passkey/i)).toHaveCount(0)
      await expectSound(page, `${name}, the emailed link`)
    })

    test(`shows no passkey card on the Security tab, ${name}`, async ({
      context,
      page,
    }, testInfo) => {
      const auth = new AuthFixtures()
      const member = await auth.createUser()
      await auth.signIn(context, member)
      await dress(page, size, look)
      await page.goto('/en/account/security')
      await turn(page, look)

      await expect(page.locator('#account-two-factor')).toBeVisible()
      await expect(page.locator('#account-passkeys')).toHaveCount(0)
      await expect(page.getByText(/passkey/i)).toHaveCount(0)
      await expectSound(page, name, TAB_AS_IT_IS)
      await attach(page, testInfo, name)
      await auth.cleanup()
    })
  }

  test('has no screen for the emailed code', async ({ page }) => {
    const answer = await page.request.get('/en/login/email-otp')
    expect(answer.status()).toBe(404)
  })

  test('answers no request for an emailed code or a passkey', async ({
    page,
  }) => {
    const code = await page.request.post(
      '/api/auth/email-otp/send-verification-otp',
      { data: { email: freshEmail(), type: 'sign-in' } },
    )
    expect(code.status()).toBe(404)
    const passkey = await page.request.get(
      '/api/auth/passkey/generate-authenticate-options',
    )
    expect(passkey.status()).toBe(404)
  })
})

test.describe('a site with passwords off', () => {
  test.skip(
    !isBuiltWithout('password'),
    'needs a build with signIn.password off',
  )
  const join = (page: Page) =>
    page.getByRole('link', { name: 'Sign up', exact: true })

  for (const { look, name, size } of VIEWS) {
    test(`signs in by the emailed link, with a line to joining, ${name}`, async ({
      page,
    }, testInfo) => {
      await dress(page, size, look)
      await stubTurnstile(page)
      await page.goto('/en/login/sign-in')
      await turn(page, look)

      await expect(address(page)).toHaveCount(1)
      await expect(page.locator('#password')).toHaveCount(0)
      await expect(page.getByText(/password/i)).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Send Magic Link' }),
      ).toBeVisible()
      await expect(
        page.getByRole('link', { name: 'Continue with Email Code' }),
      ).toBeVisible()
      await expect(join(page)).toHaveCount(1)
      await expect(join(page)).toHaveAttribute(
        'href',
        '/en/login/link-sign-up?redirectTo=%2Fen',
      )
      // The line comes after every other way in, on the page and for Tab.
      expect(
        await join(page).evaluate((line) =>
          [...document.querySelectorAll('form a')].every(
            (other) =>
              other === line ||
              Boolean(
                other.compareDocumentPosition(line) &
                Node.DOCUMENT_POSITION_FOLLOWING,
              ),
          ),
        ),
      ).toBe(true)
      await expectSound(page, name)
      await attach(page, testInfo, name)

      await tabTo(page, isFocused(page, join(page)), 'the line to joining')
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/en\/login\/link-sign-up\?/)
      await expect(
        page.getByRole('button', { name: 'Email me a sign-up link' }),
      ).toBeVisible()
      await expect(page.getByText(/password/i)).toHaveCount(0)
      await expectSound(page, `${name}, joining`)
    })

    test(`shows no password and no app on the Security tab, ${name}`, async ({
      page,
    }, testInfo) => {
      await stubTurnstile(page)
      await joinByLink(page, freshEmail())
      await dress(page, size, look)
      await page.goto('/en/account/security')
      await turn(page, look)

      await expect(page.locator('#account-passkeys')).toBeVisible()
      await expect(page.locator('#account-two-factor')).toHaveCount(0)
      await expect(page.getByText(/password/i)).toHaveCount(0)
      await expectSound(page, name, TAB_AS_IT_IS)
      await attach(page, testInfo, name)
    })
  }

  test('sends the sign-up and reset screens to sign-in', async ({ page }) => {
    for (const path of ['sign-up', 'forgot-password']) {
      await page.goto(`/en/login/${path}`)
      await expect(page).toHaveURL(/\/en\/login\/sign-in/)
      await expect(address(page)).toHaveCount(1)
    }
  })

  test('the emailed code screen has the same line to joining', async ({
    page,
  }) => {
    await page.goto('/en/login/email-otp')
    await expect(join(page)).toHaveCount(1)
  })

  test('lets a person join and come back by the emailed link', async ({
    page,
  }) => {
    await stubTurnstile(page)
    const email = freshEmail()
    await joinByLink(page, email)
    await page.goto('/en/account')
    await expect(page).toHaveURL(/\/en\/account/)
    expect((await mailSink.waitFor(email)).text).toBeTruthy()
  })
})

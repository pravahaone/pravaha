import {
  actionLinkIn,
  AuthFixtures,
  mailSink,
  throttleSignIn,
  type SunkMail,
} from './fixtures/auth'
import { expect, test, type Page } from './fixtures/test'

/** Who the site says is signed in on this page's browser. */
const signedInAs = async (page: Page): Promise<string | undefined> => {
  const answer = await page.request.get('/api/users/me')
  const { user } = (await answer.json()) as { user?: { email?: string } }
  return user?.email
}

/** The first mail to an address after `after` that `fits`, once it is there. */
const mailThat = async (
  to: string,
  after: string,
  fits: (mail: SunkMail) => boolean,
): Promise<SunkMail> => {
  let found: SunkMail | undefined
  await expect
    .poll(() => (found = mailSink.all(to, after).find(fits)) !== undefined)
    .toBe(true)
  return found!
}

/**
 * A person who signed up with a password and never opened the first mail.
 * A link or a code mailed to the address proves it as well as that first
 * mail would, so each signs the person in and confirms the address. A
 * password reset by a mailed link does not.
 */
test.describe('an account whose address is not confirmed yet', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    test.skip(!mailSink.dir(), 'needs the mail sink')
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('is signed in by a mailed link', async ({ page }) => {
    const member = await auth.createUnverifiedUser()
    const first = await mailSink.waitFor(member.email)

    const asked = await page.request.post('/api/auth/sign-in/magic-link', {
      data: { callbackURL: '/en/account', email: member.email },
    })
    expect(asked.ok()).toBe(true)
    const mail = await mailThat(member.email, first.file, ({ text }) =>
      text.includes('/auth/sign-in-link'),
    )
    await page.goto(actionLinkIn(mail.text))
    const pressed = page.waitForResponse((response) =>
      response.url().includes('/api/auth/magic-link/verify'),
    )
    await page
      .getByRole('button', { name: 'Yes, sign me in', exact: true })
      .click()

    expect((await pressed).status()).toBeLessThan(400)
    await expect(page).toHaveURL(/\/en\/account/)
    expect(await signedInAs(page)).toBe(member.email)
  })

  test('is signed in by a mailed code', async ({ page }) => {
    const member = await auth.createUnverifiedUser()
    const first = await mailSink.waitFor(member.email)

    const asked = await page.request.post(
      '/api/auth/email-otp/send-verification-otp',
      { data: { email: member.email, type: 'sign-in' } },
    )
    expect(asked.ok()).toBe(true)
    const mail = await mailThat(member.email, first.file, ({ text }) =>
      /\b\d{6}\b/.test(text),
    )
    const signedIn = await page.request.post('/api/auth/sign-in/email-otp', {
      data: { email: member.email, otp: mail.text.match(/\b\d{6}\b/)![0] },
    })

    expect(signedIn.status()).toBe(200)
    expect(await signedInAs(page)).toBe(member.email)
  })

  test('sets a new password by a mailed link, and is still to confirm the address', async ({
    page,
  }) => {
    const member = await auth.createUnverifiedUser()
    const first = await mailSink.waitFor(member.email)
    const password = 'a-new-password-for-e2e-1'
    const resetLink = /https?:\/\/\S+\/reset-password\/\S+/

    const asked = await page.request.post('/api/auth/request-password-reset', {
      data: { email: member.email, redirectTo: '/en/auth/reset-password' },
    })
    expect(asked.ok()).toBe(true)
    const mail = await mailThat(member.email, first.file, ({ text }) =>
      resetLink.test(text),
    )
    const link = new URL(mail.text.match(resetLink)![0])
    const reset = await page.request.post('/api/auth/reset-password', {
      data: { newPassword: password, token: link.pathname.split('/').at(-1) },
    })
    // Through the fixture, which paces every password sign-in of the suite.
    const signedIn = await auth.attemptSignIn(page.request, {
      ...member,
      password,
    })

    // The reset does not confirm the address: a link or a code does.
    expect(reset.status()).toBe(200)
    expect(signedIn.status).toBe(403)
    expect(await signedInAs(page)).toBeUndefined()
  })

  test('is told to look for the mail when its password sign-in is refused', async ({
    page,
  }) => {
    const member = await auth.createUnverifiedUser()

    await page.goto('/en/login/sign-in')
    await page.locator('#email').fill(member.email)
    await page.locator('#password').fill(member.password)
    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()

    await expect(page).toHaveURL(/\/en\/login\/verify-email/)
    await expect(
      page.getByText('Check your email for a verification link'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /^Resend/ })).toBeVisible()
    expect(await signedInAs(page)).toBeUndefined()

    // The page keeps the address for this tab, so it reads the same in
    // the site's other language.
    await page.goto('/es/login/verify-email')
    await expect(
      page.getByText(
        'Revisa tu correo electrónico para ver el enlace de verificación',
      ),
    ).toBeVisible()
  })
})

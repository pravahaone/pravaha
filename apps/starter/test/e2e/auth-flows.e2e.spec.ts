import {
  actionLinkIn,
  AuthFixtures,
  freshEmail,
  mailSink,
} from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { pressSignInLink } from './fixtures/link-member'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * The email-borne auth flows: address verification, magic-link sign-in and
 * emailed OTP. With `EMAIL_SINK_DIR` set the app writes every auth email to
 * disk, so these read the real token out of the real message and follow it,
 * with none of the fixture's bypass.
 *
 * A dev server already listening is reused (`reuseExistingServer`) with the
 * environment it started with, perhaps without the sink; these specs then
 * skip with the fix named rather than fail on an empty directory. A skip is
 * not a pass.
 */

/** Better Auth's own routes, driven over HTTP rather than through its JS API. */
const ROUTES = {
  otpSend: '/api/auth/email-otp/send-verification-otp',
  otpSignIn: '/api/auth/sign-in/email-otp',
  magicLinkRequest: '/api/auth/sign-in/magic-link',
} as const

test.describe('email-borne auth flows', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    // This process needs the variable to know where to read; the server
    // needs it to write.
    test.skip(
      !mailSink.dir(),
      '⚠️ EMAIL_SINK_DIR is unset: set it and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('⚠️ EMAIL VERIFICATION works end to end, with no bypass', async ({
    context,
    request,
  }) => {
    const user = await auth.createUnverifiedUser()

    // The sign-up's own mail, read before the refused sign-in below sends
    // one of its own to the same address.
    const email = await mailSink.waitFor(user.email)
    expect(email.subject).toMatch(/verif/i)

    // The negative control: an unverified account is refused, or
    // "verification worked" could mean sign-in never checked.
    const before = await auth.attemptSignIn(request, user)
    expect(before.ok, 'an UNVERIFIED account must not be able to sign in').toBe(
      false,
    )

    const link = actionLinkIn(email.text)
    expect(link, 'the verification link must carry a token').toContain('token=')

    // The mailed link opens the page that asks first. A plain fetch of it,
    // as a mail scanner makes, verifies nothing.
    const fetched = await context.request.get(link)
    expect(fetched.status(), 'the page must open').toBeLessThan(400)
    const fetchedOnly = await auth.attemptSignIn(request, user)
    expect(fetchedOnly.ok, 'fetching the mailed link must not verify').toBe(
      false,
    )

    // The page's button sends the link's token on to Better Auth's route.
    const response = await context.request.get(
      `/api/auth/verify-email${new URL(link).search}`,
    )
    expect(
      response.status(),
      'confirming the verification must not error',
    ).toBeLessThan(400)

    // Asserted through sign-in, the outcome, not the `emailVerified` flag,
    // which could be set on the wrong record.
    const after = await auth.attemptSignIn(request, user)
    expect(after.ok, 'after verifying, the same credentials must work').toBe(
      true,
    )
  })

  test('a sign-up on the form is mailed in its language, and its link returns where the form was sent from', async ({
    browser,
    page,
  }) => {
    // The form sends where it was asked to return (`?redirectTo=`, else the
    // post-login page) as the link's `callbackURL`; the mail takes its
    // language from that path when the account has none of its own.
    await stubTurnstile(page)
    await page.goto('/es/login/sign-up?redirectTo=%2Fes%2Faccount')
    const email = freshEmail()
    await page.locator('#email').fill(email)
    await page.locator('#password').fill('a-long-enough-password-9')
    await page.locator('form').getByRole('checkbox').check()
    await page.locator('form button[type="submit"]').click()
    // The form waits for the captcha's token, then shows where the mail went.
    await expect(page).toHaveURL(/\/es\/login\/verify-email/, {
      timeout: 30_000,
    })

    const mail = await mailSink.waitFor(email)
    expect(mail.subject).toBe('Verifique su correo electrónico')
    const link = actionLinkIn(mail.text)
    expect(new URL(link).searchParams.get('callbackURL')).toBe('/es/account')

    // A link that fails says so on its own page, signed out, and offers
    // nothing to press.
    const elsewhere = await browser.newContext()
    const stranger = await elsewhere.newPage()
    const broken = new URL(link)
    broken.searchParams.set('token', `x${broken.searchParams.get('token')}`)
    await stranger.goto(broken.toString())
    await expect(
      stranger.getByText(/^Ese enlace ya no es válido\./),
    ).toBeVisible()
    await expect(
      stranger.getByRole('button', { name: 'Sí, confirmar esta dirección' }),
    ).toHaveCount(0)
    await elsewhere.close()

    // The real link opens the page that says what confirming does; pressing
    // its button verifies the address, signs the member in and lands on the
    // account, which a visitor without a session is sent away from.
    await page.goto(link)
    await expect(page).toHaveURL(/\/es\/auth\/verify-email\?token=/)
    await expect(
      page.getByText(
        `La cuenta con ${email} espera a que se confirme esta dirección.`,
      ),
    ).toBeVisible()
    // A press before the page hydrates is dropped: pressed until it leaves.
    await expect(async () => {
      if (page.url().includes('/es/auth/verify-email')) {
        await page
          .getByRole('button', { name: 'Sí, confirmar esta dirección' })
          .click({ timeout: 2_000 })
      }
      await expect(page).toHaveURL(/\/es\/account$/, { timeout: 5_000 })
    }).toPass({ timeout: 30_000 })

    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })

  test('⚠️ MAGIC LINK signs a member in', async ({
    baseURL,
    context,
    page,
  }) => {
    // A magic link passes no second-factor challenge: the two-factor plugin
    // intercepts only the credential sign-ins, a known cost.
    const user = await auth.createUser()

    // Mark the sink first: signup sent a verification email, the newest
    // message for this address until the magic link lands.
    const marker = mailSink.latestFor(user.email)?.file

    const requested = await context.request.post(ROUTES.magicLinkRequest, {
      data: { callbackURL: '/en/account', email: user.email },
    })
    expect(requested.ok(), 'requesting a magic link must succeed').toBe(true)

    const email = await mailSink.waitFor(user.email, { after: marker })
    const link = actionLinkIn(email.text)

    // Opened in the page and pressed, as a person does from their mail: the
    // press sets the session cookie and redirects.
    await pressSignInLink(page, link)
    await expect(page).toHaveURL(/\/en\/account$/)

    await expect(
      page.locator('#account-emails').getByText(user.email),
      '⚠️ the magic link did not produce a usable session',
    ).toBeVisible()

    expect(baseURL).toBeTruthy()
  })

  test('⚠️ a magic link for an address with NO account is answered but never sent', async ({
    context,
  }) => {
    // Better Auth mails any address it is given and checks for an account
    // only on verify; profile's `assertTermsAccepted` hook adds
    // the check the OTP route has. The answer must match a real send (no
    // "is this address registered" oracle), and nothing may reach the sink.
    // A real send lands within the polling interval, so a short fixed wait
    // then `latestFor` is a fair negative, where `waitFor` would time out.
    const nobody = freshEmail()

    const requested = await context.request.post(ROUTES.magicLinkRequest, {
      data: { callbackURL: '/en/account', email: nobody },
    })
    expect(requested.status()).toBe(200)
    expect(await requested.json()).toEqual({ status: true })

    await new Promise((resolve) => setTimeout(resolve, 1_500))

    expect(
      mailSink.latestFor(nobody),
      '⚠️ a magic link was SENT to an address with no account',
    ).toBeUndefined()
  })

  test('⚠️ EMAILED OTP signs a member in', async ({ context }) => {
    // Six digits, five minutes (`otpLength`, `expiresIn`), asserted over
    // HTTP: this tests the mechanism, not a form.
    const user = await auth.createUser()

    // Past the signup verification email, as in the magic-link spec.
    const marker = mailSink.latestFor(user.email)?.file

    const sent = await context.request.post(ROUTES.otpSend, {
      data: { email: user.email, type: 'sign-in' },
    })
    expect(sent.ok(), 'requesting an OTP must succeed').toBe(true)

    const email = await mailSink.waitFor(user.email, { after: marker })

    // Six digits on word boundaries: a looser match could take a year or a
    // port from the body and fail as "invalid code".
    const code = email.text.match(/\b(\d{6})\b/)?.[1]

    expect(
      code,
      `no 6-digit code in the email body:\n${email.text}`,
    ).toBeTruthy()

    const signedIn = await context.request.post(ROUTES.otpSignIn, {
      data: { email: user.email, otp: code },
    })

    expect(signedIn.ok(), '⚠️ a valid emailed OTP was refused').toBe(true)

    // A wrong code must fail, or an endpoint accepting anything would pass.
    const wrong = await context.request.post(ROUTES.otpSignIn, {
      data: { email: user.email, otp: '000000' },
    })

    expect(wrong.ok(), '⚠️ an INVALID OTP was accepted').toBe(false)
  })
})

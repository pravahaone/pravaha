import {
  AuthFixtures,
  postTwoFactor,
  signInAnswered,
  throttleSignIn,
} from './fixtures/auth'
import type { TestUser } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The sign-in-time second-factor challenge: the `isSignIn` branch of Better
 * Auth's two-factor verification, which the library's view at
 * `/<locale>/login/two-factor` drives. These call `/api/auth/sign-in/email`
 * and `/api/auth/two-factor/verify-totp` directly; the challenge's screen is
 * driven end to end in `login-form.e2e.spec.ts`.
 *
 * Each test signs in on its own `request` fixture, whose cookie jar starts
 * empty, so "no session until the code is verified" means something; the
 * enrollment context's signed-in cookies are never reused.
 */

const meUser = async (
  req: import('@playwright/test').APIRequestContext,
): Promise<{ email?: string } | null | undefined> => {
  const response = await req.get('/api/users/me')
  const body = (await response.json()) as { user?: { email?: string } | null }

  return body.user
}

test.describe('sign-in-time two-factor challenge', () => {
  const auth = new AuthFixtures()

  /*
    One enrolled user for every test: enrollment is a sign-in and two more
    requests that no test here is about, each spending rate-limit budget. A
    throwaway context does it, since `beforeAll` has no test-scoped
    `context` or `request`.
  */
  let user: TestUser
  let secret: string

  test.beforeAll(async ({ browser }) => {
    const setupContext = await browser.newContext()
    user = await auth.createUser()
    await auth.signIn(setupContext, user)
    ;({ secret } = await auth.enableTotp(setupContext, user))
    await setupContext.close()
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('⚠️ a correct password on a 2FA account withholds the session until the code is verified', async ({
    request,
  }) => {
    await throttleSignIn()
    const signIn = await request.post('/api/auth/sign-in/email', {
      data: { email: user.email, password: user.password },
      failOnStatusCode: false,
    })
    await signInAnswered()

    expect(
      signIn.ok(),
      'the password is correct, so the request itself must succeed',
    ).toBe(true)

    const signInBody = (await signIn.json()) as {
      twoFactorMethods?: string[]
      twoFactorRedirect?: boolean
    }

    expect(
      signInBody.twoFactorRedirect,
      '⚠️ a correct password on a 2FA-enrolled account must NOT sign in on its own',
    ).toBe(true)
    // Only the app: an emailed code would let the mailbox in past it.
    expect(signInBody.twoFactorMethods).toEqual(['totp'])

    // Better Auth withholds the session here rather than creating one and
    // upgrading it; checked on the cookie jar the sign-in just used.
    expect(
      await meUser(request),
      'a password alone must not produce a session on a 2FA-enrolled account',
    ).toBeFalsy()

    const code = await auth.totpCode(secret)
    const verified = await postTwoFactor(
      request,
      '/api/auth/two-factor/verify-totp',
      { code },
    )

    expect(
      verified.ok(),
      `a correct TOTP code must complete the sign-in (${verified.status()}: ${(await verified.text()).slice(0, 200)})`,
    ).toBe(true)

    expect(
      (await meUser(request))?.email,
      '⚠️ a correct second-factor code must produce a real, usable session',
    ).toBe(user.email)
  })

  test('⚠️ a wrong TOTP code does not complete the sign-in', async ({
    request,
  }) => {
    await throttleSignIn()
    const signIn = await request.post('/api/auth/sign-in/email', {
      data: { email: user.email, password: user.password },
    })
    await signInAnswered()
    expect(signIn.ok()).toBe(true)

    const rejected = await postTwoFactor(
      request,
      '/api/auth/two-factor/verify-totp',
      { code: '000000' },
    )

    expect(
      rejected.status(),
      'the refusal must be the code being wrong, not the rate limiter answering',
    ).not.toBe(429)
    expect(
      rejected.ok(),
      '⚠️ a WRONG second-factor code must not complete the sign-in',
    ).toBe(false)

    expect(
      await meUser(request),
      'a rejected code must not leave a session behind',
    ).toBeFalsy()
  })

  test('signing in on a 2FA account still refuses a wrong password up front', async ({
    request,
  }) => {
    // The challenge comes only after the password is accepted; a 2FA
    // account does not skip that gate.
    await throttleSignIn()
    const signIn = await request.post('/api/auth/sign-in/email', {
      data: { email: user.email, password: 'definitely-not-the-real-password' },
      failOnStatusCode: false,
    })
    await signInAnswered()

    expect(
      signIn.ok(),
      'a wrong password on a 2FA account must be refused, not offered a challenge',
    ).toBe(false)

    const body = (await signIn.json().catch(() => ({}))) as {
      twoFactorRedirect?: boolean
    }
    expect(body.twoFactorRedirect).toBeFalsy()
  })
})

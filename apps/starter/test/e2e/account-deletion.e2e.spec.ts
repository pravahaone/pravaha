import {
  actionLinkIn,
  AuthFixtures,
  mailSink,
  postTwoFactor,
  tokenIn,
} from './fixtures/auth'
import type { TestUser } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Self-service account closure, through profile's endpoints: the password,
 * and a second-factor code when one is enrolled, arms a token, and a separate
 * mailed link redeems it. No bypass: the step-up is real, the token is read
 * out of the mailed link (`mailSink`), and the confirmation is a real POST.
 * The closure pages are not driven here, only their endpoints.
 *
 * The "already closed" answer needs the row still found by its token with
 * `deletedAt` set. A second confirm of the same link cannot reach it, since
 * the first clears the token and the second finds no row ("no longer
 * valid"); an account closed another way, by staff, while a token is still
 * armed can, and `auth.close()` stands in for that.
 */

const ROUTES = {
  cancel: '/api/users/cancel-account-deletion',
  confirm: '/api/users/confirm-account-deletion',
  request: '/api/users/request-account-deletion',
} as const

/**
 * Assert a 200, and on failure report what the server said, not only the
 * status.
 */
const expectOk = async (
  response: { status: () => number; text: () => Promise<string> },
  label: string,
) => {
  if (response.status() !== 200) {
    const body = await response.text()
    throw new Error(
      `${label}: expected 200, got ${response.status()}.\nServer said: ${body.slice(0, 800)}`,
    )
  }
}

const meUser = async (
  req: import('@playwright/test').APIRequestContext,
): Promise<{ email?: string } | null | undefined> => {
  const response = await req.get('/api/users/me')
  const body = (await response.json()) as { user?: { email?: string } | null }

  return body.user
}

test.describe('self-service account closure', () => {
  const auth = new AuthFixtures()

  test.beforeAll(() => {
    // As in `auth-flows.e2e.spec.ts`: a reused dev server may lack
    // `EMAIL_SINK_DIR`. A skip is not a pass.
    test.skip(
      !mailSink.dir(),
      '⚠️ EMAIL_SINK_DIR is unset: set it and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('⚠️ the full round trip closes the account and kills the session', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    // Mark the sink first: signup already sent a verification email.
    const marker = mailSink.latestFor(user.email)?.file

    const requested = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(requested, 'request-account-deletion')

    const email = await mailSink.waitFor(user.email, { after: marker })
    expect(email.subject).toMatch(/clos/i)

    const token = tokenIn(actionLinkIn(email.text))

    // The positive control: the session is alive until confirmation, so its
    // end below is the closure's doing.
    expect(
      (await meUser(context.request))?.email,
      'setup: the session must be alive before confirming, or this proves nothing',
    ).toBe(user.email)

    const confirmed = await context.request.post(ROUTES.confirm, {
      data: { token },
    })
    await expectOk(confirmed, 'confirm-account-deletion')
    expect(JSON.parse(await confirmed.text()) as { ok?: boolean }).toEqual({
      ok: true,
    })

    // Same cookie jar, no sign-out: closure only sets `deletedAt`, and the
    // Better Auth adapter's own lookups pass no `trash`, so the session stops
    // resolving. This asserts it rather than inferring it.
    expect(
      await meUser(context.request),
      '⚠️ the session must die the moment the account is closed',
    ).toBeFalsy()

    const signInAfter = await auth.attemptSignIn(context.request, user)
    expect(
      signInAfter.ok,
      'a closed account must not be able to sign in either',
    ).toBe(false)
  })

  test('wrong password is refused, and no request gets armed', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const response = await context.request.post(ROUTES.request, {
      data: { password: 'definitely-not-the-real-password' },
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(400)
    expect(
      (
        JSON.parse(await response.text()) as {
          errors?: { message?: string }[]
        }
      ).errors?.[0]?.message,
    ).toBe('That password was not right.')

    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
    })

    expect(
      stored.deletionRequestedAt,
      'a failed step-up must not arm a pending request',
    ).toBeFalsy()
  })

  test('cancelling a pending request clears it and allows a fresh one', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const marker = mailSink.latestFor(user.email)?.file
    const first = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(first, 'first request-account-deletion')
    const firstEmail = await mailSink.waitFor(user.email, { after: marker })

    const armed = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(
      armed.deletionRequestedAt,
      'setup: a request must actually be armed before cancelling proves anything',
    ).toBeTruthy()

    const cancelled = await context.request.post(ROUTES.cancel)
    await expectOk(cancelled, 'cancel-account-deletion')

    const clearedRow = await payload.findByID({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
      // The token is hidden from every other read.
      showHiddenFields: true,
    })
    expect(
      clearedRow.deletionRequestedAt,
      'cancel must clear the pending request',
    ).toBeFalsy()
    expect(clearedRow.deletionTokenHash).toBeFalsy()

    // A fresh request still works, so cancelling left nothing half-set (a
    // stale token, an expiry without one) to jam the next.
    const secondMarker = mailSink.latestFor(user.email)?.file
    const second = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(second, 'request-account-deletion after cancelling')
    await mailSink.waitFor(user.email, {
      after: secondMarker ?? firstEmail.file,
    })
  })

  test('a superseded token (requested again) is rejected as invalid', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const marker = mailSink.latestFor(user.email)?.file
    const first = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(first, 'first request-account-deletion')
    const firstEmail = await mailSink.waitFor(user.email, { after: marker })
    const staleToken = tokenIn(actionLinkIn(firstEmail.text))

    // A new request replaces the token, so only the newest link works.
    const second = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(second, 'second request-account-deletion')
    await mailSink.waitFor(user.email, { after: firstEmail.file })

    const response = await context.request.post(ROUTES.confirm, {
      data: { token: staleToken },
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(400)
    expect(
      (
        JSON.parse(await response.text()) as {
          errors?: { message?: string }[]
        }
      ).errors?.[0]?.message,
    ).toBe('That link is no longer valid.')
  })

  test('an expired token is rejected, even though it still matches', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const marker = mailSink.latestFor(user.email)?.file
    const requested = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(requested, 'request-account-deletion')
    const email = await mailSink.waitFor(user.email, { after: marker })
    const token = tokenIn(actionLinkIn(email.text))

    // Backdated rather than waiting out the day: the endpoint checks the
    // stored expiry itself, so a token that still matches can be refused.
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        deletionTokenExpiresAt: new Date(Date.now() - 1_000).toISOString(),
      },
      overrideAccess: true,
    })

    const response = await context.request.post(ROUTES.confirm, {
      data: { token },
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(400)
    expect(
      (
        JSON.parse(await response.text()) as {
          errors?: { message?: string }[]
        }
      ).errors?.[0]?.message,
    ).toBe('That link is no longer valid.')
  })

  test('confirming a still-armed token for an already-closed account is idempotent', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const marker = mailSink.latestFor(user.email)?.file
    const requested = await context.request.post(ROUTES.request, {
      data: { password: user.password },
    })
    await expectOk(requested, 'request-account-deletion')
    const email = await mailSink.waitFor(user.email, { after: marker })
    const token = tokenIn(actionLinkIn(email.text))

    // Closed another way while the token is still armed (see the header).
    await auth.close(user.id)

    const response = await context.request.post(ROUTES.confirm, {
      data: { token },
      failOnStatusCode: false,
    })

    await expectOk(
      response,
      'confirm-account-deletion on an already-closed account',
    )
    expect(
      JSON.parse(await response.text()) as {
        alreadyClosed?: boolean
        ok?: boolean
      },
    ).toEqual({ alreadyClosed: true, ok: true })
  })

  test.describe('second-factor step-up', () => {
    /*
      One enrolled user shared by the three tests: enrollment is two
      `/two-factor/*` requests, which Better Auth allows 3 of per 10 seconds,
      so one per test would trip it. An enrolled user gets no session from
      `signIn` alone, so each test signs in with `signInWithTotp`. The
      step-up's own code check runs in process, not over `/two-factor/*`.
      `beforeAll` has no `context`, so a throwaway one enrolls.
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

    test('missing method/code is refused once 2FA is enrolled', async ({
      context,
    }) => {
      await auth.signInWithTotp(context, user, secret)

      const response = await context.request.post(ROUTES.request, {
        data: { password: user.password },
        failOnStatusCode: false,
      })

      expect(response.status()).toBe(400)
      expect(
        (
          JSON.parse(await response.text()) as {
            errors?: { message?: string }[]
          }
        ).errors?.[0]?.message,
      ).toBe('Enter a code from your second-factor method to confirm this.')
    })

    test('a wrong TOTP code is refused', async ({ context }) => {
      await auth.signInWithTotp(context, user, secret)

      const response = await context.request.post(ROUTES.request, {
        data: { password: user.password, method: 'totp', code: '000000' },
        failOnStatusCode: false,
      })

      expect(response.status()).toBe(400)
      expect(
        (
          JSON.parse(await response.text()) as {
            errors?: { message?: string }[]
          }
        ).errors?.[0]?.message,
      ).toBe('That code was not accepted.')
    })

    test('the closing form sends an emailed code and takes it', async ({
      context,
      page,
    }) => {
      // An account of its own whose second step is the emailed code: the
      // starter sends no emailed code to an account with an app.
      const holder = await auth.createUser()
      await auth.signIn(context, holder)
      const enabled = await postTwoFactor(
        context.request,
        '/api/auth/two-factor/enable',
        { method: 'otp', password: holder.password },
      )
      expect(enabled.ok(), 'two-step turned on with the emailed code').toBe(
        true,
      )

      await page.goto('/en/account/delete-account')
      await page.locator('#delete-account-password').fill(holder.password)
      await page
        .getByLabel('Where the code comes from')
        .selectOption({ label: 'Email or text message' })
      const beforeCode = mailSink.latestFor(holder.email)?.file
      await page.getByRole('button', { name: 'Send me a code' }).click()
      await expect(
        page.getByRole('button', { name: 'Send another code' }),
      ).toBeVisible()
      const sent = await mailSink.waitFor(holder.email, { after: beforeCode })
      const code = sent.text.match(/\b(\d{6})\b/)?.[1]
      expect(code, 'the mailed second-step code').toBeTruthy()

      await page.locator('#delete-account-code').fill(code!)
      const beforeLink = mailSink.latestFor(holder.email)?.file
      await page
        .getByRole('button', { name: 'Send confirmation email' })
        .click()
      await expect(
        page.getByText('We sent a confirmation link to your email address.'),
      ).toBeVisible()
      const link = await mailSink.waitFor(holder.email, { after: beforeLink })
      expect(link.subject).toMatch(/clos/i)
    })

    test('a correct TOTP code passes the step-up and arms a request', async ({
      context,
    }) => {
      const payload = await getPayloadClient()
      await auth.signInWithTotp(context, user, secret)

      const marker = mailSink.latestFor(user.email)?.file
      const code = await auth.totpCode(secret)

      const response = await context.request.post(ROUTES.request, {
        data: { password: user.password, method: 'totp', code },
      })
      await expectOk(
        response,
        'request-account-deletion with a valid TOTP code',
      )

      await mailSink.waitFor(user.email, { after: marker })

      const stored = await payload.findByID({
        collection: 'users',
        id: user.id,
        depth: 0,
        overrideAccess: true,
      })
      expect(
        stored.deletionRequestedAt,
        'a passed second-factor step-up must arm the pending request',
      ).toBeTruthy()

      // Leave the fixture user in a normal (non-pending) state.
      await context.request.post(ROUTES.cancel)
    })
  })
})

import { buildBetterAuthSchemaOptions } from '@pravahaone/payload-profile/auth'

import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The `/sign-in/email` limiter refuses once its cap, read from the profile's
 * Better Auth options, is reached. It counts in the server's memory, one
 * budget for every spec's `request` sign-ins, and recovers only after an
 * idle window, so this runs in its own project after every other and still
 * waits out a full window first: the count resets on idle, not when a
 * project starts. Each attempt uses a wrong password, since the limiter
 * counts a request before the credentials are checked.
 */

const rule =
  buildBetterAuthSchemaOptions().rateLimit.customRules['/sign-in/email']

test.describe('sign-in rate limiter', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test(`allows ${rule.max} failed attempts, then refuses the next one with 429`, async ({
    request,
  }) => {
    test.setTimeout(120_000)

    const user = await auth.createUser()

    // A fresh window; the `+ 5` covers a timer that fires early.
    await new Promise((resolve) =>
      setTimeout(resolve, (rule.window + 5) * 1_000),
    )

    // Not `attemptSignIn`, which throws on the 429 this spec is here to see.
    const attempt = () =>
      request.post('/api/auth/sign-in/email', {
        data: { email: user.email, password: 'wrong-password' },
        failOnStatusCode: false,
      })

    for (let i = 1; i <= rule.max; i += 1) {
      const response = await attempt()

      expect(
        response.status(),
        `attempt ${i}/${rule.max} should be a bad-credentials refusal, ` +
          'not a throttle: the limiter should not trigger this early',
      ).toBe(401)
    }

    const throttled = await attempt()

    expect(
      throttled.status(),
      `⚠️ THE LIMITER DID NOT TRIGGER after ${rule.max} attempts within the ` +
        `window: a credential-stuffing script would not be stopped either`,
    ).toBe(429)

    // Sent with the 429, so a real client knows when it may retry.
    expect(throttled.headers()['x-retry-after']).toBeTruthy()
  })
})

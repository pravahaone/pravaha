import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The seed clears every collection before it writes. Payload's website
 * template ships it behind `POST /next/seed`, guarded only by "someone is
 * signed in", and on a site whose members are users that is anyone. The
 * route is gone: seeding is `payload seed`, from a shell. This holds it gone
 * for a member and for an admin alike.
 */
test.describe('the seed is not reachable over HTTP', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  for (const roles of [[], ['core:superuser']] as const) {
    test(`POST /next/seed is not found for ${roles.length ? 'a superuser' : 'an account holder'}`, async ({
      context,
      page,
    }) => {
      const user = await auth.createUser({ roles: [...roles] })
      await auth.signIn(context, user)

      const response = await page.request.post('/next/seed', {
        failOnStatusCode: false,
      })

      expect(response.status()).toBe(404)
    })
  }
})

import type { Browser } from '@playwright/test'

import { AuthFixtures, mailSink, type TestUser } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

const SUBJECT = 'New sign-in to your account'

/**
 * A sign-in from a browser the account has not used before is mailed to its
 * owner, once; the same browser signing in again is not. An account minutes
 * old is being set up and is not mailed, so the spec ages it first.
 */
test.describe('the new-device notice', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  const agedUser = async (): Promise<TestUser> => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.db.updateOne({
      collection: 'users',
      data: { createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() },
      where: { id: { equals: user.id } },
    })
    return user
  }

  const noticesFor = (email: string, after?: string) =>
    mailSink.all(email, after).filter((mail) => mail.subject === SUBJECT)

  const signInFresh = async (browser: Browser, user: TestUser) => {
    const context = await browser.newContext()
    await auth.signIn(context, user)
    return context
  }

  test('a new browser is mailed once; the same browser again is not', async ({
    browser,
  }) => {
    const user = await agedUser()
    const marker = mailSink.latestFor(user.email)?.file

    const first = await signInFresh(browser, user)
    const notice = await mailSink.waitFor(user.email, { after: marker })
    expect(notice.subject).toBe(SUBJECT)
    expect(notice.text).toContain('Device')
    expect(notice.text).toContain('/en/login/forgot-password')
    expect(notice.text).not.toMatch(/you can ignore it/i)

    // The same browser signing in again is known.
    await auth.signIn(first, user)
    await first.close()
    // Another browser is new again.
    const second = await signInFresh(browser, user)
    await second.close()
    await expect
      .poll(() => noticesFor(user.email, marker).length, { timeout: 10_000 })
      .toBe(2)
  })

  test('an account minutes old is not mailed', async ({ browser }) => {
    const user = await auth.createUser()
    const context = await signInFresh(browser, user)
    await context.close()
    // Give a notice, were one sent, time to land.
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(noticesFor(user.email)).toHaveLength(0)
  })

  test('a sign-in that owes its second factor is mailed once, when the code is given', async ({
    browser,
  }) => {
    const user = await agedUser()
    const setup = await browser.newContext()
    await auth.signIn(setup, user)
    const { secret } = await auth.enableTotp(setup, user)
    await setup.close()
    const marker = mailSink.latestFor(user.email)?.file

    const context = await browser.newContext()
    await auth.signInWithTotp(context, user, secret)
    await context.close()
    await expect
      .poll(() => noticesFor(user.email, marker).length, { timeout: 10_000 })
      .toBe(1)
  })
})

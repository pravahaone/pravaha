import { AUTH_ORIGIN, AuthFixtures, mailSink } from './fixtures/auth'
import { expect, test } from './fixtures/test'

const NEW_PASSWORD = 'a-new-long-enough-password-7'

/**
 * A changed password is mailed to the account's owner, whichever way it
 * was changed: the Security tab's card, or the reset link. The notice is
 * the owner's chance to act if it was not them, so it carries the reset
 * screen's link, and a reset signs the account out on every device.
 */
test.describe('the password-changed notice', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('changing the password on the Security tab mails the owner', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const marker = mailSink.latestFor(user.email)?.file

    await page.goto('/en/account/security')
    await page.getByLabel('Current password').fill(user.password)
    await page.getByLabel('New password').fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Update password' }).click()

    const notice = await mailSink.waitFor(user.email, { after: marker })
    expect(notice.subject).toBe('Your password was changed')
    expect(notice.text).toContain('/en/login/forgot-password')
  })

  test('resetting it by the emailed link mails the owner and signs every device out', async ({
    browser,
    request,
  }) => {
    const user = await auth.createUser()
    // A device signed in with the old password, as whoever took it would be.
    const elsewhere = await browser.newContext()
    await auth.signIn(elsewhere, user)
    const fetchSessionCookie = async () =>
      (await (
        await elsewhere.request.get('/api/auth/get-session', {
          headers: { origin: AUTH_ORIGIN },
        })
      ).json()) as { session?: unknown } | null
    expect(
      await fetchSessionCookie(),
      'signed in before the reset',
    ).toBeTruthy()

    const before = mailSink.latestFor(user.email)?.file

    const asked = await request.post('/api/auth/request-password-reset', {
      data: { email: user.email, redirectTo: '/en/login/reset-password' },
      headers: { origin: AUTH_ORIGIN },
    })
    expect(asked.ok()).toBe(true)
    const resetMail = await mailSink.waitFor(user.email, { after: before })
    expect(resetMail.subject).toBe('Reset your password')

    // Better Auth's link carries the token in its path.
    const token = resetMail.text.match(/\/reset-password\/([^?\s/]+)/)?.[1]
    expect(token, 'a reset token in the mailed link').toBeTruthy()

    const reset = await request.post('/api/auth/reset-password', {
      data: { newPassword: NEW_PASSWORD, token },
      headers: { origin: AUTH_ORIGIN },
    })
    expect(reset.ok()).toBe(true)

    const notice = await mailSink.waitFor(user.email, {
      after: resetMail.file,
    })
    expect(notice.subject).toBe('Your password was changed')

    // `revokeSessionsOnPasswordReset`: the old session does not outlive it.
    expect(await fetchSessionCookie(), 'no session after the reset').toBeNull()
    await elsewhere.close()
  })
})

import { AuthFixtures, freshEmail } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * The address decides a page's language, and the account's language is the
 * language of its mail: a new account takes the page's, signing in never
 * moves a member, and saving it on the Preferences tab keeps the page.
 */
test.describe('the account’s language', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  const preferring = async (preferredLocale: string) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'users',
      id: user.id,
      data: { preferredLocale } as never,
      overrideAccess: true,
    })
    return user
  }

  test('does not move a member who signs in on a page in another language', async ({
    context,
    page,
  }) => {
    const user = await preferring('es')
    await auth.signIn(context, user)
    await page.goto('/en')

    // The member is known to the page once the avatar's menu is drawn.
    await expect(
      page.getByRole('button', { name: /E2E fixture/ }).first(),
    ).toBeVisible()
    await page.waitForTimeout(1_000)
    await expect(page).toHaveURL(/\/en$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })

  test('of a new account is the language of the page it signed up on', async ({
    page,
  }) => {
    // The browser itself prefers English: the page's language is what counts.
    await stubTurnstile(page)
    await page.goto('/es/login/sign-up')
    const email = freshEmail()
    await page.locator('#email').fill(email)
    await page.locator('#password').fill('a-long-enough-password-9')
    await page.locator('form').getByRole('checkbox').check()
    await page.locator('form button[type="submit"]').click()
    await expect(page).toHaveURL(/\/es\/login\/verify-email/, {
      timeout: 30_000,
    })

    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'users',
      depth: 0,
      overrideAccess: true,
      where: { email: { equals: email } },
    })
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
    expect(docs).toHaveLength(1)
    expect((docs[0] as { preferredLocale?: string }).preferredLocale).toBe('es')
  })

  test('is saved on the Preferences tab without moving the page', async ({
    context,
    page,
  }) => {
    const user = await preferring('en')
    await auth.signIn(context, user)
    await page.goto('/en/account/preferences')

    // The page also reports the device's time zone by itself, with a save
    // to the same address: wait for the answer to the language's own.
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        /\/api\/users\//.test(response.url()) &&
        Object.hasOwn(
          response.request().postDataJSON() ?? {},
          'preferredLocale',
        ),
    )
    await page.getByLabel('Preferred language').click()
    await page.getByRole('option', { name: 'Español' }).click()
    expect((await saved).ok()).toBe(true)

    await page.waitForTimeout(1_000)
    await expect(page).toHaveURL(/\/en\/account\/preferences$/)
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })
    expect((stored as { preferredLocale?: string }).preferredLocale).toBe('es')
  })

  test('is sent once the page’s own save of the device’s zone has answered, and both are kept', async ({
    context,
    page,
  }) => {
    const user = await preferring('en')
    await auth.signIn(context, user)

    // On a member's first page the site saves the device's time zone by
    // itself. That save is held back here, as a slow server would hold it.
    const order: string[] = []
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(/\/api\/users\//, async (route) => {
      const request = route.request()
      if (request.method() !== 'PATCH') return route.continue()
      if (!Object.hasOwn(request.postDataJSON() ?? {}, 'deviceTimezone')) {
        order.push('language sent')
        return route.continue()
      }
      order.push('zone sent')
      await held
      const response = await route.fetch()
      order.push('zone answered')
      return route.fulfill({ response })
    })
    await page.goto('/en/account/preferences')
    await expect.poll(() => order).toEqual(['zone sent'])

    await page.getByLabel('Preferred language').click()
    await page.getByRole('option', { name: 'Español' }).click()
    // Time enough for a save that did not wait to go out.
    await page.waitForTimeout(1_000)
    expect(order).toEqual(['zone sent'])

    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        Object.hasOwn(
          response.request().postDataJSON() ?? {},
          'preferredLocale',
        ),
    )
    release()
    expect((await saved).ok()).toBe(true)
    expect(order).toEqual(['zone sent', 'zone answered', 'language sent'])

    const payload = await getPayloadClient()
    const stored = (await payload.findByID({
      collection: 'users',
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })) as { deviceTimezone?: null | string; preferredLocale?: string }
    expect(stored.preferredLocale).toBe('es')
    expect(stored.deviceTimezone).toBeTruthy()
  })
})

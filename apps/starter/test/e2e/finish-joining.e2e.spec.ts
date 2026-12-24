import type { BrowserContext, Page } from '@playwright/test'

import { AuthFixtures, type TestUser } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { holdScripts } from './fixtures/hydration'
import { expect, test } from './fixtures/test'

const TERMS = /I am at least \d+ years old/
const STEP = /\/en\/auth\/finish-joining/
// The way out reads one way where the site has a provider on to name, and
// another where it has none; which it is depends on the machine's settings.
const WAY_OUT = /^Sign in (that way|to that account) instead\.$/

const tick = (page: Page) => page.getByRole('checkbox', { name: TERMS })

/**
 * The finish step of joining through a provider. No provider answers in
 * a test, so the spec makes an account as a provider's press leaves it:
 * unfinished, with no terms accepted.
 */
test.describe('the finish step of joining through a provider', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  const read = async (id: TestUser['id']) => {
    const payload = await getPayloadClient()
    const found = await payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { id: { equals: id } },
    })
    return found.docs[0]
  }

  const unfinished = async (context: BrowserContext): Promise<TestUser> => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.db.updateOne({
      collection: 'users',
      data: {
        joinUnfinished: true,
        termsAcceptedAt: null,
        termsAcceptedVersion: null,
      } as never,
      where: { id: { equals: user.id } },
    })
    await auth.signIn(context, user)
    return user
  }

  test('a sign-in screen sends an unfinished account to the step, which the terms finish', async ({
    context,
    page,
  }) => {
    const user = await unfinished(context)

    // A page for members sees no member and offers the sign-in screen.
    await page.goto('/en/account/security')
    await expect(
      page.getByText('You need to be signed in to see this page.'),
    ).toBeVisible({ timeout: 20_000 })
    await page.getByRole('link', { name: 'Sign in', exact: true }).click()
    await expect(page).toHaveURL(STEP)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Finish joining' }),
    ).toBeVisible()

    // Unticked, the press sends nothing and says so at the tick.
    await page.getByRole('button', { name: 'Create my account' }).click()
    await expect(
      page.getByText('Accept the terms of use to sign up.'),
    ).toBeVisible()
    expect((await read(user.id))?.joinUnfinished).toBe(true)

    await tick(page).check()
    await page.getByRole('button', { name: 'Create my account' }).click()
    // The account's gate asks to come back to the tab it stood on, which
    // now draws for a member.
    await expect(page).toHaveURL(/\/en\/account\/security$/)
    await expect(
      page
        .getByRole('navigation', { name: 'Account settings' })
        .getByRole('link', { name: 'Profile' }),
    ).toBeVisible()
    const finished = await read(user.id)
    expect(finished?.joinUnfinished).toBe(false)
    expect(finished?.termsAcceptedAt).toBeTruthy()

    // A sign-in screen no longer sends the member to the step.
    await page.goto('/en/login/sign-in')
    await page.waitForLoadState('networkidle')
    await expect(page).not.toHaveURL(STEP)
  })

  test('holds both buttons until the page can answer a press', async ({
    context,
    page,
  }) => {
    await unfinished(context)
    const release = await holdScripts(page)
    await page.goto('/en/auth/finish-joining', { waitUntil: 'commit' })
    const create = page.getByRole('button', { name: 'Create my account' })
    const other = page.getByRole('button', { name: WAY_OUT })

    // As the server drew it: a press now would be lost and say nothing.
    await expect(create).toBeVisible()
    await expect(create).toBeDisabled()
    await expect(other).toBeDisabled()

    release()
    await expect(create).toBeEnabled()
    await expect(other).toBeEnabled()
  })

  test('a press made while the page loads is answered once it can be', async ({
    context,
    page,
  }) => {
    await unfinished(context)
    const release = await holdScripts(page)
    await page.goto('/en/auth/finish-joining', { waitUntil: 'commit' })
    const create = page.getByRole('button', { name: 'Create my account' })
    await expect(create).toBeVisible()

    // The press waits for a held button. A button that is not held takes
    // it at once, on a page that cannot answer yet, and it is lost.
    const press = create.click()
    await Promise.race([
      press,
      new Promise((resolve) => setTimeout(resolve, 2_000)),
    ])
    release()
    await press
    await expect(
      page.getByText('Accept the terms of use to sign up.'),
    ).toBeVisible()
  })

  test('the other way out deletes the unfinished account and opens the sign-in screen', async ({
    context,
    page,
  }) => {
    const user = await unfinished(context)

    await page.goto('/en/auth/finish-joining')
    await page.getByRole('button', { name: WAY_OUT }).click()
    await expect(page).toHaveURL(/\/en\/login\/sign-in/)
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    expect(await read(user.id)).toBeUndefined()
  })

  test('a finished member who opens the step goes on, to the page asked for or the home page', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/en/auth/finish-joining')
    await expect(page).toHaveURL(/\/en$/)
    await page.goto('/en/auth/finish-joining?redirectTo=%2Fen%2Faccount')
    await expect(page).toHaveURL(/\/en\/account$/)
  })
})

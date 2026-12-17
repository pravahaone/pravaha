import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

const FROM_GOOGLE = 'https://lh3.googleusercontent.com/a/photo=s96-c'
// A 1 by 1 PNG, carried in the value as an uploaded picture is.
const PICTURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/**
 * A member's avatar, in the header's menu and on the profile page: the
 * generated one unless the site turned a source of pictures on, and whatever
 * picture `/api/users/me` names as `avatar`.
 */
test.describe("a member's avatar", () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('is the generated one by default, and asks no other server for a picture', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'users',
      data: { image: FROM_GOOGLE } as never,
      id: user.id,
      overrideAccess: true,
    })
    await auth.signIn(context, user)

    const asked: string[] = []
    page.on('request', (request) => {
      if (/googleusercontent\.com|gravatar\.com/.test(request.url())) {
        asked.push(request.url())
      }
    })
    await page.goto('/en')

    const trigger = page.getByRole('button', { name: /^Your account/ })
    await expect(
      trigger.locator('[data-slot=avatar-fallback] svg'),
    ).toBeVisible()
    await expect(trigger.locator('[data-slot=avatar-image]')).toHaveCount(0)

    const me = await page.evaluate(async () => {
      const response = await fetch('/api/users/me')
      return ((await response.json()) as { user: Record<string, unknown> }).user
    })
    expect(me.avatar).toBeNull()
    expect(me).not.toHaveProperty('gravatar')

    // The menu's own picture is the same part.
    await trigger.click()
    const menu = page.getByRole('menu')
    await expect(menu.locator('[data-slot=avatar-fallback] svg')).toBeVisible()
    await expect(menu.locator('[data-slot=avatar-image]')).toHaveCount(0)

    // The profile page draws no picture the site does not show.
    await page.goto('/en/account')
    await expect(page.locator('#account-name #name')).toBeVisible()
    await expect(page.locator('[data-slot=avatar-image]')).toHaveCount(0)
    expect(asked).toEqual([])
  })

  test('offers no control for a picture where the site takes no upload, and the server takes none', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')

    // The card is there with its name field, without the picture's control.
    await expect(page.locator('#account-name #name')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Change avatar' }),
    ).toBeHidden()

    // A picture sent without the control is refused.
    const refused = await page.evaluate(async (image) => {
      const response = await fetch('/api/auth/update-user', {
        body: JSON.stringify({ image }),
        headers: { 'content-type': 'application/json' },
        method: 'POST',
      })
      return response.status
    }, PICTURE)
    expect(refused).toBe(400)

    await page.reload()
    await expect(page.locator('#account-name #name')).toBeVisible()
    await expect(page.locator('[data-slot=avatar-image]')).toHaveCount(0)
    const stored = await (
      await getPayloadClient()
    ).findByID({
      collection: 'users',
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })
    expect((stored as { image?: null | string }).image ?? null).toBeNull()
  })

  test('draws the picture the server names, in the menu and on the profile page', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    // What the server answers where the site turned a source on.
    await page.route('**/api/users/me', async (route) => {
      const response = await route.fetch()
      const body = (await response.json()) as { user: Record<string, unknown> }
      await route.fulfill({
        json: { ...body, user: { ...body.user, avatar: PICTURE } },
        response,
      })
    })
    await page.goto('/en/account')

    const trigger = page.getByRole('button', { name: /^Your account/ })
    await expect(
      trigger.locator('img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', PICTURE)
    await expect(
      page.locator('#account-details img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', PICTURE)
  })
})

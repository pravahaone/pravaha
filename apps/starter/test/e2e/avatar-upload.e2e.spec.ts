import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test, type Page } from './fixtures/test'

/**
 * The Profile tab of a site that takes an uploaded picture (`avatars.upload`
 * in the profile plugin's options). The starter takes none, so a run of the
 * whole suite leaves these out. They run alone, with this file named, on a
 * server built and started with `E2E_AVATAR_UPLOAD=true`, and with the same
 * variable set for the run: the starter's config turns the option on for it.
 */

// A 1 by 1 PNG.
const PICTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)
// The longest `image` the profile plugin stores, in characters.
const LIMIT = 8192

const getStored = async (id: number | string): Promise<null | string> =>
  (
    (await (
      await getPayloadClient()
    ).findByID({
      collection: 'users',
      depth: 0,
      id,
      overrideAccess: true,
    })) as { image?: null | string }
  ).image ?? null

const card = (page: Page) => page.locator('#account-name')

test.describe('the Profile tab of a site that takes an uploaded picture', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('takes a chosen picture, and shows it in the card, the menu and after a reload', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')

    await expect(
      card(page).getByRole('button', { name: 'Change avatar' }),
    ).toBeVisible()
    await card(page).locator('input[type=file]').setInputFiles({
      buffer: PICTURE,
      mimeType: 'image/png',
      name: 'picture.png',
    })

    // The browser makes the picture small; the server stores it as sent.
    await expect
      .poll(() => getStored(user.id))
      .toMatch(/^data:image\/(?:jpeg|png|webp);base64,/)
    const stored = (await getStored(user.id))!
    expect(stored.length).toBeLessThanOrEqual(LIMIT)
    await expect(
      card(page).locator('img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', stored)

    await page.reload()
    await expect(
      page.locator('#account-details img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', stored)
    await expect(
      page
        .getByRole('button', { name: /^Your account/ })
        .locator('img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', stored)
    await expect(
      card(page).locator('img[data-slot=avatar-image]'),
    ).toHaveAttribute('src', stored)
  })

  test('takes no file that is not a picture, chosen or sent by hand', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')

    await expect(
      card(page).getByRole('button', { name: 'Change avatar' }),
    ).toBeVisible()
    await card(page)
      .locator('input[type=file]')
      .setInputFiles({
        buffer: Buffer.from('These are notes, not a picture.'),
        mimeType: 'image/png',
        name: 'notes.png',
      })
    await expect(
      page.getByText("Couldn't upload this image. Try another image."),
    ).toBeVisible()
    expect(await getStored(user.id)).toBeNull()

    // The same bytes sent without the control, named as a PNG.
    const answer = await page.evaluate(
      async (image) => {
        const response = await fetch('/api/auth/update-user', {
          body: JSON.stringify({ image }),
          headers: { 'content-type': 'application/json' },
          method: 'POST',
        })
        return response.ok
      },
      `data:image/png;base64,${Buffer.from('These are notes, not a picture.').toString('base64')}`,
    )
    expect(answer).toBe(false)
    expect(await getStored(user.id)).toBeNull()

    await page.reload()
    await expect(page.locator('#account-name #name')).toBeVisible()
    await expect(page.locator('img[data-slot=avatar-image]')).toHaveCount(0)
  })
})

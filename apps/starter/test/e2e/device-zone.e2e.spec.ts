import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The device's zone for a signed-in member: the account keeps
 * the zone the device reports, for its mails, and a member whose own zone
 * the device disagrees with is offered the device's, which they may take
 * or decline. The browser here is in Tokyo; the account says London.
 * A new account's reminder toast can stack over the offer, so the stack
 * is opened, as a pointer over it opens it, before a button is pressed.
 */
test.describe("the device's zone", () => {
  const auth = new AuthFixtures()
  test.use({ timezoneId: 'Asia/Tokyo' })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  const inLondon = async () => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'users',
      data: { timezone: 'Europe/London' } as never,
      id: user.id,
      overrideAccess: true,
    })
    return { payload, user }
  }

  const stored = async (
    payload: Awaited<ReturnType<typeof getPayloadClient>>,
    id: number | string,
  ) =>
    (await payload.findByID({
      collection: 'users',
      depth: 0,
      id,
      overrideAccess: true,
    })) as unknown as { deviceTimezone?: null | string; timezone?: string }

  test('is kept for the account, and the account’s own zone kept when the member says so', async ({
    context,
    page,
  }) => {
    const { payload, user } = await inLondon()
    await auth.signIn(context, user)

    await page.goto('/en')
    const offer = page.getByText('This device is in another time zone')
    await expect(offer).toBeVisible({ timeout: 20_000 })
    await page.locator('[data-sonner-toast][data-front="true"]').hover()
    await page.getByRole('button', { name: 'Keep London' }).click()
    await expect(offer).toBeHidden()

    await expect
      .poll(async () => (await stored(payload, user.id)).deviceTimezone, {
        timeout: 15_000,
      })
      .toBe('Asia/Tokyo')
    expect((await stored(payload, user.id)).timezone).toBe('Europe/London')
    expect(
      await page.evaluate(() =>
        localStorage.getItem(
          'pravaha:device-zone:kept:Europe/London|Asia/Tokyo',
        ),
      ),
    ).toBe('1')
  })

  test('changes the account’s zone to the device’s when the member takes it', async ({
    context,
    page,
  }) => {
    const { payload, user } = await inLondon()
    await auth.signIn(context, user)

    await page.goto('/en')
    const use = page.getByRole('button', { name: 'Use Tokyo time' })
    await expect(use).toBeVisible({ timeout: 20_000 })
    await page.locator('[data-sonner-toast][data-front="true"]').hover()
    await use.click()
    await expect
      .poll(async () => (await stored(payload, user.id)).timezone, {
        timeout: 15_000,
      })
      .toBe('Asia/Tokyo')
  })
})

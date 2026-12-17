import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * A member fixing their own name a few times in one sitting: a typo, put
 * back, changed again. Every save is kept, the sixth as the first.
 */
test.describe('a profile save', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('is kept the sixth time a member fixes their name in one sitting', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/account')
    const card = page.locator('#account-name')
    const family = card.locator('input[name="additionalFields.familyName"]')
    const save = async (name: string) => {
      await family.fill(name)
      const answer = page.waitForResponse(/\/api\/auth\/update-user/)
      await card.getByRole('button', { name: 'Save changes' }).click()
      return (await answer).status()
    }

    for (const name of ['Smiht', 'Smith', 'Smyth', 'Smith', 'Smith-L']) {
      expect(await save(name), `the save of ${name}`).toBe(200)
    }
    expect(await save('Smith-Lee'), 'the sixth save').toBe(200)
    await page.reload()
    await expect(family).toHaveValue('Smith-Lee')
  })
})

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A field that is a calendar day shows the day picked, before the save and
 * after a reload, wherever the editor's browser is.
 */
for (const timezoneId of ['Pacific/Kiritimati', 'Pacific/Midway']) {
  test.describe(`a day in the panel, from ${timezoneId}`, () => {
    test.use({ timezoneId })
    const auth = new AuthFixtures()
    const fixtures = new Fixtures()

    test.afterAll(async () => {
      await fixtures.cleanup()
      await auth.cleanup()
    })

    test('is the day picked, of an activity and of a legal document', async ({
      context,
      page,
    }) => {
      const payload = await getPayloadClient()
      const slug = uniqueSlug('day')
      const location = await payload.create({
        collection: 'locations',
        data: { name: `Hall ${slug}`, slug: `hall-${slug}` } as never,
        overrideAccess: true,
      })
      fixtures.track('locations', location.id)
      const noon = (day: number) => `2027-10-0${day}T12:00:00.000Z`
      const activity = await payload.create({
        collection: 'activities',
        data: {
          daysOff: [{ day: noon(1) }],
          location: location.id,
          name: `Class ${slug}`,
          repeats: { days: ['Monday'], every: 'week' },
          times: [
            {
              firstDay: noon(1),
              lastDay: noon(2),
              start: '18:00',
            },
          ],
        } as never,
        overrideAccess: true,
      })
      fixtures.track('activities', activity.id)

      await auth.signInAsAdmin(context)
      await page.goto(`/admin/collections/activities/${activity.id}`)
      const picked = {
        daysOff__0__day: 'Oct 4, 2027',
        times__0__firstDay: 'Oct 5, 2027',
        times__0__lastDay: 'Oct 6, 2027',
      }
      const input = (name: string) => page.locator(`#field-${name} input`)
      await expect(input('daysOff__0__day')).toHaveValue('Oct 1, 2027')
      for (const [name, day] of Object.entries(picked)) {
        await input(name).fill(day)
        await input(name).press('Enter')
        await expect(input(name)).toHaveValue(day)
      }
      await page.locator('#action-save').click()
      await expect(page.locator('.payload-toast-container')).toContainText(
        /success/i,
      )
      const saved = await payload.findByID({
        collection: 'activities',
        depth: 0,
        id: activity.id,
        overrideAccess: true,
      })
      expect(saved).toMatchObject({
        daysOff: [{ day: noon(4) }],
        times: [{ firstDay: noon(5), lastDay: noon(6) }],
      })
      await page.reload()
      for (const [name, day] of Object.entries(picked)) {
        await expect(input(name)).toHaveValue(day)
      }

      const {
        docs: [legal],
      } = await payload.find({
        collection: 'legal-documents',
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })
      const effective = String(legal!.effectiveDate).slice(0, 10)
      await page.goto(`/admin/collections/legal-documents/${legal!.id}`)
      await expect(input('effectiveDate')).toHaveValue(
        new Intl.DateTimeFormat('en-US', {
          dateStyle: 'medium',
          timeZone: 'UTC',
        }).format(new Date(`${effective}T12:00:00.000Z`)),
      )
    })
  })
}

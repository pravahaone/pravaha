import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * An all-day session is its calendar days: a day picked in the panel is the
 * day stored and shown, for a staffer a day ahead of the event's location, and
 * the event's page prints the days with no hours.
 */
test.describe('an all-day session', () => {
  // UTC+14, where the event's location is at UTC-11.
  test.use({ timezoneId: 'Pacific/Kiritimati' })
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('keeps the days picked in the panel, and prints them with no hours', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('festival')
    const location = await payload.create({
      collection: 'locations',
      data: {
        name: `Ground ${slug}`,
        slug: `ground-${slug}`,
        timezone: 'Pacific/Midway',
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        sessions: [
          {
            capacity: 5,
            endTime: '2027-11-02T02:00:00.000Z',
            startTime: '2027-11-02T00:00:00.000Z',
          },
        ],
        slug,
        title: `Festival ${slug}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)

    await auth.signInAsAdmin(context)
    await page.goto(`/admin/collections/events/${event.id}`)
    // A click before the panel hydrates selects nothing: click until the
    // session's field shows.
    const sessionsTab = page.getByRole('tab', { name: 'Sessions' })
    const allDay = page.getByRole('checkbox', { name: 'All day' })
    const showSession = () =>
      expect(async () => {
        if ((await sessionsTab.getAttribute('aria-selected')) !== 'true') {
          await sessionsTab.click()
        }
        await expect(allDay).toBeVisible({ timeout: 2_000 })
      }).toPass({ timeout: 30_000 })
    await showSession()
    const start = page.locator('#field-sessions__0__startTime')
    const firstDay = page.locator('#field-sessions__0__firstDay input')
    const lastDay = page.locator('#field-sessions__0__lastDay input')
    await expect(start).toBeVisible()
    await allDay.check()
    await expect(firstDay).toBeVisible()
    await expect(start).toBeHidden()
    await firstDay.fill('Oct 4, 2027')
    await firstDay.press('Enter')
    await lastDay.fill('Oct 6, 2027')
    await lastDay.press('Enter')
    await page.locator('#action-save').click()
    await expect(page.locator('.payload-toast-container')).toContainText(
      /success/i,
    )

    const saved = (await payload.findByID({
      collection: 'events',
      depth: 0,
      id: event.id,
      overrideAccess: true,
    })) as unknown as { sessions: object[] }
    expect(saved.sessions[0]).toMatchObject({
      allDay: true,
      endTime: '2027-10-07T10:59:59.999Z',
      firstDay: '2027-10-04T12:00:00.000Z',
      lastDay: '2027-10-06T12:00:00.000Z',
      startTime: '2027-10-04T11:00:00.000Z',
    })

    await page.reload()
    await showSession()
    await expect(firstDay).toHaveValue('Oct 4, 2027')
    await expect(lastDay).toHaveValue('Oct 6, 2027')

    await page.goto(`/en/events/${slug}`)
    const when = page
      .getByRole('listitem')
      .filter({ hasText: /Monday, October 4\s–\sWednesday, October 6, 2027/ })
    await expect(when).toBeVisible()
    await expect(when).not.toContainText(/\d:\d\d/)
  })
})

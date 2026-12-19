import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * What recurs at a location, on its page:
 * the schedule lists today first, at the clock time of the place, with the
 * evening class at its season's time. The fixtures are the spec's own.
 */
test.describe('a location’s schedule', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('lists today’s activities first, at the place’s clock and in its season', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('community-hall')
    const hall = await payload.create({
      collection: 'locations',
      data: {
        name: `Community Hall ${slug}`,
        slug,
        timezone: 'America/Chicago',
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', hall.id)
    const every = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]
    for (const data of [
      {
        name: `Morning walk ${slug}`,
        times: [{ end: '08:15', start: '07:30' }],
      },
      {
        name: `Evening class ${slug}`,
        times: [
          { from: '11', start: '18:00', until: '4' },
          { from: '5', start: '19:00', until: '10' },
        ],
      },
    ]) {
      const activity = await payload.create({
        collection: 'activities',
        data: {
          ...data,
          location: hall.id,
          repeats: { days: every, every: 'week' },
        } as never,
        overrideAccess: true,
      })
      fixtures.track('activities', activity.id)
    }

    const pageSlug = uniqueSlug('schedule')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'listing',
            collection: 'activities',
            filters: { activities: { location: [hall.id] } },
            limit: 20,
            populateBy: 'collection',
            view: 'schedule',
          },
        ],
        slug: pageSlug,
        title: `Schedule ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    const month = Number(
      new Intl.DateTimeFormat('en-US', {
        month: 'numeric',
        timeZone: 'America/Chicago',
      }).format(new Date()),
    )
    // The time and its AM or PM are joined by a narrow no-break space.
    const evening = month >= 5 && month <= 10 ? /7:00\sPM/ : /6:00\sPM/

    const response = await page.goto(`/en/${pageSlug}`)
    expect(response?.status()).toBe(200)
    const today = page.locator('li').filter({
      has: page.locator('time[aria-current="date"]'),
    })
    await expect(today.locator('h3')).toContainText('Today')
    await expect(
      today.getByText(`Morning walk ${slug}`, { exact: true }),
    ).toBeVisible()
    await expect(today.getByText(/7:30\sAM/).first()).toBeVisible()
    await expect(today.getByText(evening).first()).toBeVisible()
  })
})

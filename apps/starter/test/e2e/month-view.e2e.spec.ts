import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

// East of UTC, where a local midnight is the day before in UTC.
test.use({
  timezoneId: 'Asia/Tokyo',
  viewport: { height: 900, width: 1280 },
})

/**
 * The listing's month grid: a day clicked is the day chosen, in a browser
 * east of UTC, and the items listed beneath are that day's.
 */
test.describe('the month view', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('chooses the day clicked east of UTC', async ({ page }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('center')
    const center = await payload.create({
      collection: 'locations',
      data: { name: `Center ${slug}`, slug, timezone: 'Asia/Tokyo' } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', center.id)
    const activity = await payload.create({
      collection: 'activities',
      data: {
        location: center.id,
        name: `Morning class ${slug}`,
        repeats: {
          days: [
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
          ],
          every: 'week',
        },
        times: [{ end: '08:15', start: '07:30' }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('activities', activity.id)

    const pageSlug = uniqueSlug('month')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          {
            blockType: 'listing',
            collection: 'activities',
            filters: { activities: { location: [center.id] } },
            limit: 20,
            populateBy: 'collection',
            variant: 'month',
            view: 'calendar',
          },
        ],
        slug: pageSlug,
        title: `Month ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    const response = await page.goto(`/en/${pageSlug}`)
    expect(response?.status()).toBe(200)

    // A marked day of the month shown, other than the one chosen first; on
    // the month's last day the next month holds them. A click before
    // hydration is dropped, so each is retried while it has not taken.
    const other = page.locator(
      'td[role="gridcell"].underline:not([data-selected]):not([data-outside])',
    )
    await expect(page.locator('td[role="gridcell"]').first()).toBeVisible()
    await expect(async () => {
      if ((await other.count()) === 0) {
        await page.getByRole('button', { name: /next month/i }).click()
      }
      await expect(other.first()).toBeVisible({ timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    const day = String(await other.first().getAttribute('data-day'))
    expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    // A second click on a chosen day clears it, so the day is clicked only
    // while it is not chosen; the phone's agenda beneath is hidden.
    const cell = page.locator(`td[role="gridcell"][data-day="${day}"]`)
    const chosen = page.locator('h3:visible > time')
    await expect(async () => {
      if ((await cell.getAttribute('data-selected')) === null) {
        await cell.getByRole('button').click()
      }
      await expect(chosen).toHaveAttribute('datetime', day, { timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    await expect(
      page.getByText(`Morning class ${slug}`, { exact: true }).first(),
    ).toBeVisible()
  })
})

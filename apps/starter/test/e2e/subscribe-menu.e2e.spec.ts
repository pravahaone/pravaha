import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The calendar of a listing of events as a visitor subscribes to it: a link
 * for Apple's and Google's, each with the feed's address whole, and the
 * address to copy; there when nothing is coming, and not where two locations
 * are chosen, which no feed holds.
 */
test.describe('the menu that subscribes to a calendar', () => {
  const fixtures = new Fixtures()
  const paths = { month: '', none: '', two: '' }
  const slug = uniqueSlug('hall')

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const place = async (name: string) => {
      const location = await payload.create({
        collection: 'locations',
        data: { active: true, name, slug: name } as never,
        overrideAccess: true,
      })
      fixtures.track('locations', location.id)
      return location.id
    }
    const [hall, other] = [await place(slug), await place(uniqueSlug('other'))]
    const start = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        location: hall,
        sessions: [
          {
            capacity: 20,
            endTime: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
            startTime: start.toISOString(),
          },
        ],
        slug: uniqueSlug('talk'),
        title: `Talk ${slug}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    const listing = async (locations: unknown[], variant?: string) => {
      const pageSlug = uniqueSlug('calendar')
      const page = await payload.create({
        collection: 'pages',
        data: {
          _status: 'published',
          hero: { type: 'none' },
          layout: [
            {
              blockType: 'listing',
              collection: 'events',
              filters: { events: { location: locations } },
              limit: 6,
              populateBy: 'collection',
              variant,
              view: 'calendar',
            },
          ],
          slug: pageSlug,
          title: `Calendar ${pageSlug}`,
        } as never,
        draft: false,
        overrideAccess: true,
      })
      fixtures.track('pages', page.id)
      return `/en/${pageSlug}`
    }
    paths.month = await listing([hall], 'month')
    paths.none = await listing([other])
    paths.two = await listing([hall, other])
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('opens from the keyboard, links to Apple’s and Google’s and copies the address', async ({
    baseURL,
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto(paths.month)
    const button = page.getByRole('button', {
      name: 'Subscribe to the calendar',
    })
    await expect(button).toHaveAccessibleDescription(
      'It updates by itself. This can take a day.',
    )
    // A key before hydration opens nothing, so it is pressed until one does.
    const items = page.getByRole('menuitem')
    await expect(async () => {
      if ((await items.count()) === 0) await button.press('Enter')
      await expect(items).toHaveCount(3, { timeout: 1_000 })
    }).toPass({ timeout: 15_000 })
    await expect(items.first()).toBeFocused()

    const https = `${new URL(baseURL!).origin}/api/events/calendar.ics?locale=en&location=${slug}`
    const webcal = https.replace(/^https?:/, 'webcal:')
    const hrefs = await items.evaluateAll((all) =>
      all.map((item) => item.getAttribute('href')),
    )
    expect(hrefs[0]).toBe(webcal)
    expect(new URL(hrefs[1]!).searchParams.get('cid')).toBe(webcal)

    // "Copy link" is the last item; the menu stays open and says it is done,
    // on the item and to a screen reader.
    await page.keyboard.press('End')
    await expect(items.last()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(items.last()).toHaveText('Link copied')
    await expect(
      page.getByRole('status').filter({ hasText: 'Link copied' }),
    ).toHaveCount(1)
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      https,
    )
    await expect(items.last()).toHaveText('Copy link')
    await page.keyboard.press('Escape')
    await expect(items).toHaveCount(0)
    await expect(button).toBeFocused()

    // What is copied is a calendar.
    const feed = await context.request.get(https)
    expect(feed.headers()['content-type']).toContain('text/calendar')
    expect(await feed.text()).toContain(`SUMMARY:Talk ${slug}`)
  })

  test('is there when nothing is coming, and not where two locations are chosen', async ({
    page,
  }) => {
    const button = page.getByRole('button', {
      name: 'Subscribe to the calendar',
    })
    await page.goto(paths.none)
    await expect(page.getByText('No upcoming events.')).toBeVisible()
    await expect(button).toBeVisible()

    await page.goto(paths.two)
    await expect(page.getByText(`Talk ${slug}`)).toBeVisible()
    await expect(button).toHaveCount(0)
  })
})

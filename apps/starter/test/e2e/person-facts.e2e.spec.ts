import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A person's page: the facts block reads
 * the biography (the name in its own script marked with its language,
 * the dates as far as they are known, the earlier name), and a timeline
 * of the entries naming the person prints each date as far as it is
 * known, oldest first. The fixtures are the spec's own.
 */
test.describe('a person’s page', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('shows the biography’s facts and a timeline whose dates say only what is known', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('volunteer')
    const person = await payload.create({
      collection: 'biographies',
      data: {
        _status: 'published',
        born: { date: '1931-04-09T12:00:00.000Z', precision: 'day' },
        died: {
          circa: true,
          date: '2004-11-04T12:00:00.000Z',
          precision: 'month',
        },
        earlierName: 'Elinor Harwood',
        name: `Elin Hart ${slug}`,
        nameInScript: 'Έλιν Χαρτ',
        nameLanguage: 'el',
        role: 'A founding volunteer',
        slug,
      },
      overrideAccess: true,
    })
    fixtures.track('biographies', person.id)
    const entry = async (title: string, when: Record<string, unknown>) => {
      const created = await payload.create({
        collection: 'timeline-entries',
        data: {
          _status: 'published',
          biographies: [person.id],
          title: `${title} ${slug}`,
          when,
        } as never,
        overrideAccess: true,
      })
      fixtures.track('timeline-entries', created.id)
    }
    await entry('The first summer fair', {
      date: '1962-06-14T12:00:00.000Z',
      precision: 'month',
    })
    await entry('Building the house', {
      date: '1965-01-01T12:00:00.000Z',
      end: '1967-01-01T12:00:00.000Z',
      precision: 'year',
    })

    const pageSlug = uniqueSlug('person')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          { biography: person.id, blockType: 'personFacts' },
          {
            blockType: 'listing',
            collection: 'timeline-entries',
            filters: { timelineEntries: { biographies: [person.id] } },
            populateBy: 'collection',
            view: 'timeline',
          },
        ],
        slug: pageSlug,
        title: `Elin Hart ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    const response = await page.goto(`/en/${pageSlug}`)
    expect(response?.status()).toBe(200)
    await expect(page.locator('p[lang="el"]')).toHaveText('Έλιν Χαρτ')
    await expect(page.getByText('A founding volunteer')).toBeVisible()
    await expect(page.getByText('Elinor Harwood')).toBeVisible()
    await expect(
      page.locator('time[datetime="1931-04-09T12:00:00.000Z"]'),
    ).toHaveText('Apr 9, 1931')
    await expect(
      page.locator('time[datetime="2004-11-01T12:00:00.000Z"]'),
    ).toHaveText('c. November 2004')

    const timeline = page.locator('ol').filter({ hasText: slug })
    await expect(timeline.locator('h3')).toHaveText([
      `The first summer fair ${slug}`,
      `Building the house ${slug}`,
    ])
    await expect(timeline.locator('time').first()).toHaveText('June 1962')
    await expect(timeline.locator('time').nth(1)).toHaveText(/^1965\s–\s1967$/)
  })
})

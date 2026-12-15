import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The location header block: a page an editor builds
 * shows a location's address, phone, hours and contact card from the
 * record, the same parts the built-in landing page shows, with the `Place`
 * structured data. The fixtures are the spec's own.
 */
test.describe('a page with a location header', () => {
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('shows the record’s address, hours and contact card, and the built-in page shows the same', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('hall')
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        address: {
          locality: 'Springfield',
          postalCode: '62701',
          region: 'IL',
          streetAddress: '12 Elm Street',
        },
        alternateName: 'the Hall',
        hours: [
          { closes: '17:00', days: ['Monday', 'Friday'], opens: '09:00' },
        ],
        name: `Hall ${slug}`,
        phones: [{ number: '+12175550100' }],
        slug,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)

    const pageSlug = uniqueSlug('visit')
    const built = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'locationHeader', location: location.id }],
        slug: pageSlug,
        title: `Visit ${pageSlug}`,
      } as never,
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', built.id)

    for (const path of [`/en/${pageSlug}`, `/en/locations/${slug}`]) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(200)
      await expect(page.getByText('12 Elm Street')).toBeVisible()
      await expect(page.getByText('Monday, Friday')).toBeVisible()
      await expect(page.getByText('09:00–17:00')).toBeVisible()
      await expect(
        page.getByRole('link', { name: 'Save to Contacts' }),
      ).toHaveAttribute('href', `/en/locations/${slug}/vcard`)

      const jsonLd = await page
        .locator('script[type="application/ld+json"]')
        .first()
        .textContent()
      const data = JSON.parse(jsonLd ?? '{}') as Record<string, unknown>
      expect(data['@type']).toBe('Place')
      expect(data.alternateName).toBe('the Hall')
      expect(data.openingHoursSpecification).toEqual([
        {
          '@type': 'OpeningHoursSpecification',
          closes: '17:00',
          dayOfWeek: ['Monday', 'Friday'],
          opens: '09:00',
        },
      ])
    }
  })
})

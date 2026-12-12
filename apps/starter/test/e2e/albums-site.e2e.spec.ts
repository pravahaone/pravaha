import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The albums on the site. A public album shows everyone its public photos
 * and a signed-in member the rest; a photo opens in a lightbox that pages
 * by key and closes on Escape; every picture is fetched from its generated
 * sizes, never through the image optimizer. A members' album asks a
 * signed-out reader to sign in and is kept out of the index and of search
 * engines. A large album shows its photos a hundred at a time. An event's
 * page lists the albums of its photos.
 */

const auth = new AuthFixtures()
const fixtures = new Fixtures()

test.afterAll(async () => {
  await fixtures.cleanup()
  await auth.cleanup()
})

const jpeg = (background: string) =>
  sharp({ create: { background, channels: 3, height: 800, width: 1200 } })
    .jpeg()
    .toBuffer()

/** An album, its photos as `walls` says (each approved), published, its cover the first. */
const publishedAlbum = async (
  access: string,
  walls: readonly string[],
  extra: Record<string, unknown> = {},
) => {
  const payload = await getPayloadClient()
  const slug = uniqueSlug('album')
  const album = await payload.create({
    collection: 'albums',
    data: { access, date: '2026-06-14', slug, title: slug, ...extra } as never,
    overrideAccess: true,
  })
  fixtures.track('albums', album.id)
  const photos = []
  for (const [index, wall] of walls.entries()) {
    const bytes = await jpeg(['#6a8caf', '#af8c6a', '#8caf6a'][index % 3]!)
    const photo = await payload.create({
      collection: 'album-photos',
      data: {
        access: wall,
        album: album.id,
        alt: `${wall} photo ${index + 1}`,
        caption: `Caption ${index + 1}`,
        people: 'adults',
        review: { status: 'approved' },
      } as never,
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${slug}-${index}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    fixtures.track('album-photos', photo.id)
    photos.push(photo)
  }
  await payload.update({
    collection: 'albums',
    data: { _status: 'published', cover: photos[0]?.id } as never,
    id: album.id,
    overrideAccess: true,
  })
  return { album, photos, slug }
}

test.describe('the albums on the site', () => {
  test('a public album shows everyone its public photos in a lightbox, and a member the rest', async ({
    browser,
    page,
  }) => {
    const { slug } = await publishedAlbum('public', [
      'public',
      'public',
      'member',
    ])

    await page.goto(`/en/albums/${slug}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(slug)
    const thumbnails = page.locator('[data-album-photo]')
    await expect(thumbnails).toHaveCount(2)
    await expect(
      page.getByText('to see more photos in this album'),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Ask us to remove it' }),
    ).toHaveAttribute('href', '/en/contact')

    // Straight from the file route's sizes, never the optimizer.
    const src = await thumbnails.first().locator('img').getAttribute('src')
    expect(src).toMatch(/^\/api\/album-photos\/file\//)

    // Indexed, and described as a gallery of what everyone may see.
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]'),
    ).toHaveCount(0)
    const structured = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    const gallery = structured
      .map((text) => JSON.parse(text) as Record<string, unknown>)
      .find((data) => data['@type'] === 'ImageGallery')
    expect(gallery?.image).toHaveLength(2)

    // The lightbox: opens on the photo, pages, closes on Escape.
    await thumbnails.first().click()
    await expect(page.getByText('Caption 1')).toBeVisible()
    await page.getByRole('button', { name: 'Next photo' }).click()
    await expect(page.getByText('Caption 2')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Next photo' })).toHaveCount(
      0,
    )

    const member = await auth.createUser()
    const signedIn = await browser.newContext()
    await auth.signIn(signedIn, member)
    const memberPage = await signedIn.newPage()
    await memberPage.goto(`/en/albums/${slug}`)
    await expect(memberPage.locator('[data-album-photo]')).toHaveCount(3)
    await expect(
      memberPage.getByText('to see more photos in this album'),
    ).toHaveCount(0)
    await signedIn.close()
  })

  test('a members’ album asks a signed-out reader to sign in, and is not indexed', async ({
    browser,
    page,
  }) => {
    const { slug } = await publishedAlbum('member', ['member'])

    await page.goto(`/en/albums/${slug}`)
    await expect(
      page.getByRole('heading', { name: 'Sign in to see this album' }),
    ).toBeVisible()
    // Exactly: the header's "Sign in or create an account" is a link too.
    await expect(
      page.getByRole('link', { exact: true, name: 'Sign in' }),
    ).toHaveAttribute(
      'href',
      `/en/login/sign-in?redirectTo=${encodeURIComponent(`/en/albums/${slug}`)}`,
    )
    await expect(page.getByText(slug)).toHaveCount(0)

    await page.goto('/en/albums')
    await expect(page.getByRole('link', { name: slug })).toHaveCount(0)

    const member = await auth.createUser()
    const signedIn = await browser.newContext()
    await auth.signIn(signedIn, member)
    const memberPage = await signedIn.newPage()
    await memberPage.goto(`/en/albums/${slug}`)
    await expect(memberPage.locator('[data-album-photo]')).toHaveCount(1)
    await expect(memberPage.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      /noindex/,
    )
    await memberPage.goto('/en/albums')
    await expect(memberPage.getByRole('link', { name: slug })).toBeVisible()
    await signedIn.close()
  })

  test('a large album shows its photos a hundred at a time, with a link to show more', async ({
    page,
  }) => {
    test.slow()
    const { slug } = await publishedAlbum(
      'public',
      Array.from({ length: 101 }, () => 'public'),
    )

    await page.goto(`/en/albums/${slug}`)
    const thumbnails = page.locator('[data-album-photo]')
    await expect(thumbnails).toHaveCount(100)
    await expect(page.getByText('101 photos')).toBeVisible()
    await page
      .getByRole('link', { exact: true, name: 'Show more photos' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/en/albums/${slug}\\?page=2$`))
    await expect(thumbnails).toHaveCount(101)
    await expect(
      page.getByRole('link', { exact: true, name: 'Show more photos' }),
    ).toHaveCount(0)
  })

  test('an event’s page lists the albums of its photos', async ({ page }) => {
    const payload = await getPayloadClient()
    const waiver = await payload.find({
      collection: 'legal-documents',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'liability-waiver' } },
    })
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: uniqueSlug('Album hall'),
        slug: uniqueSlug('album-hall'),
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    start.setUTCHours(10, 0, 0, 0)
    const eventSlug = uniqueSlug('album-event')
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'whole-event',
        location: location.id,
        sessions: [
          {
            capacity: 20,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Morning',
            startTime: start.toISOString(),
          },
        ],
        slug: eventSlug,
        title: eventSlug,
        waiver: waiver.docs[0]!.id,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    const { slug } = await publishedAlbum('public', ['public'], {
      event: event.id,
    })

    await page.goto(`/en/events/${eventSlug}`)
    await expect(page.getByRole('heading', { name: 'Photos' })).toBeVisible()
    await expect(page.getByRole('link', { name: slug })).toHaveAttribute(
      'href',
      `/en/albums/${slug}`,
    )
  })
})

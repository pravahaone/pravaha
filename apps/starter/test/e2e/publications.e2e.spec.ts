import type { Locator, Page } from '@playwright/test'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Follow a link to the page `to` names, tolerating a click lost to
 * hydration: on a production build under load the page can hydrate after
 * the click, which is then discarded with every actionability check
 * satisfied. The click is repeated only while the page has not moved, so
 * it is safe however long hydration takes.
 */
const follow = async (page: Page, link: Locator, to: RegExp) => {
  await expect(async () => {
    if (!to.test(page.url())) await link.click()
    await expect(page).toHaveURL(to, { timeout: 2_000 })
  }).toPass()
}

/**
 * The publication reader: the listing, a publication's contents, an entry
 * with its breadcrumb and neighbors, and the wall as the browser sees it:
 * anonymous, then signed in as a member. Fixtures are unique per run, so
 * nothing here asserts on seed content.
 */
test.describe('publications', () => {
  const auth = new AuthFixtures()
  const content = new Fixtures()

  test.afterAll(async () => {
    await content.cleanup()
    await auth.cleanup()
  })

  test('a public publication is listed, read entry by entry, and its tree gives the way around', async ({
    page,
  }) => {
    const publication = await content.publication({
      entries: [
        { bodyText: 'The opening article.', slug: 'opening', title: 'Opening' },
        { bodyText: 'The second article.', slug: 'second', title: 'Second' },
        {
          bodyText: 'A sidebar to the second.',
          parent: 'second',
          slug: 'sidebar',
          title: 'Sidebar',
        },
      ],
      title: 'E2E public issue',
    })

    await page.goto('/en/publications')
    await follow(
      page,
      page.getByRole('link', { name: /E2E public issue/ }).first(),
      new RegExp(`/en/publications/${publication.slug}$`),
    )

    const contents = page.getByRole('navigation', { name: 'Contents' })
    await expect(contents.getByRole('link')).toHaveText([
      'Opening',
      'Second',
      'Sidebar',
    ])
    await follow(
      page,
      contents.getByRole('link', { name: 'Sidebar' }),
      new RegExp(`/publications/${publication.slug}/second/sidebar$`),
    )
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sidebar')
    await expect(page.getByText('A sidebar to the second.')).toBeVisible()

    const trail = page.getByRole('navigation', { name: 'You are here' })
    await expect(trail.getByRole('link')).toHaveText([
      'E2E public issue',
      'Second',
    ])
    await expect(
      page.getByRole('link', { name: /Previous\s+Second/ }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: /Next/ })).toHaveCount(0)
  })

  test('an entry shows the contents beside it, folded on a small screen, and a part with no text lists what it holds', async ({
    page,
  }) => {
    const publication = await content.publication({
      entries: [
        { bodyText: '', slug: 'part-one', title: 'Part one' },
        {
          bodyText: 'The first chapter.',
          parent: 'part-one',
          slug: 'chapter-one',
          title: 'Chapter one',
        },
        {
          bodyText: 'The second chapter.',
          parent: 'part-one',
          slug: 'chapter-two',
          title: 'Chapter two',
        },
      ],
      title: 'E2E book',
    })

    await page.setViewportSize({ height: 900, width: 1280 })
    await page.goto(`/en/publications/${publication.slug}/part-one`)
    const contents = page.getByRole('navigation', { name: 'Contents' })
    await expect(contents.getByRole('link')).toHaveText([
      'Part one',
      'Chapter one',
      'Chapter two',
    ])
    await expect(
      contents.getByRole('link', { exact: true, name: 'Part one' }),
    ).toHaveAttribute('aria-current', 'page')
    const beneath = page.getByRole('navigation', { name: 'In this entry' })
    await expect(beneath.getByRole('link')).toHaveText([
      'Chapter one',
      'Chapter two',
    ])

    await page.setViewportSize({ height: 800, width: 390 })
    await page.goto(`/en/publications/${publication.slug}/part-one/chapter-two`)
    await expect(contents).toBeHidden()
    await page.getByText('Contents', { exact: true }).click()
    await expect(
      contents.getByRole('link', { exact: true, name: 'Chapter two' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  test('a series has a page that lists its parts, linked from each part', async ({
    page,
  }) => {
    const first = await content.publication({
      entries: [
        { bodyText: 'Letter one.', slug: 'letter', title: 'Letter one' },
      ],
      title: 'E2E spring issue',
    })
    const second = await content.publication({
      entries: [
        { bodyText: 'Letter two.', slug: 'letter', title: 'Letter two' },
      ],
      title: 'E2E summer issue',
    })
    const payload = await getPayloadClient()
    const slug = uniqueSlug('series')
    const series = await payload.create({
      collection: 'series',
      data: { slug, title: 'E2E letters' },
      overrideAccess: true,
    })
    content.track('series', series.id)
    for (const [part, publication] of [first, second].entries()) {
      await payload.update({
        collection: 'publication-entries',
        data: { part: part + 1, series: series.id },
        overrideAccess: true,
        where: { publication: { equals: publication.id } },
      })
    }

    await page.goto(`/en/publications/${first.slug}/letter`)
    await follow(
      page,
      page.getByRole('link', { exact: true, name: 'Parts of this series' }),
      new RegExp(`/en/publications/series/${slug}$`),
    )
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'E2E letters',
    )
    const parts = page.getByRole('navigation', {
      name: 'Parts of this series',
    })
    await expect(parts.getByRole('link')).toHaveText([
      /Part 1: Letter one\s+· E2E spring issue/,
      /Part 2: Letter two\s+· E2E summer issue/,
    ])
  })

  test('a member publication is invisible anonymously and readable signed in', async ({
    context,
    page,
  }) => {
    const publication = await content.publication({
      access: 'member',
      entries: [{ bodyText: 'For members.', slug: 'inside', title: 'Inside' }],
      title: 'E2E members issue',
    })

    await page.goto('/en/publications')
    await expect(
      page.getByRole('link', { name: /E2E members issue/ }),
    ).toHaveCount(0)
    const anonymous = await page.goto(
      `/en/publications/${publication.slug}/inside`,
    )
    expect(anonymous?.status()).toBe(404)

    await auth.signInAs(context, null)
    await page.goto(`/en/publications/${publication.slug}/inside`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inside')
    await expect(page.getByText('For members.')).toBeVisible()
  })

  test('the list of publications goes on to a further page, which holds the older ones', async ({
    page,
  }) => {
    // One more than a page holds (12), each created after the one before.
    const made: { slug: string }[] = []
    for (let at = 0; at < 13; at += 1)
      made.push(
        await content.publication({ entries: [], title: `E2E run ${at}` }),
      )
    const card = (slug: string) =>
      page.locator(`a[href="/en/publications/${slug}"]`)

    await page.goto('/en/publications')
    await expect(card(made[12]!.slug)).toBeVisible()
    await expect(card(made[0]!.slug)).toHaveCount(0)

    await follow(
      page,
      page.getByRole('link', { name: 'Go to next page' }),
      /\/en\/publications\/page\/2$/,
    )
    await expect(card(made[0]!.slug)).toBeVisible()
    await expect(page).toHaveTitle(/Publications, page 2/)
  })
})

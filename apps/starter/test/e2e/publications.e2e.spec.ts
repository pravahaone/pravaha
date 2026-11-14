import type { Locator, Page } from '@playwright/test'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures } from './fixtures/content'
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
})

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { atPanel, expect, panel, test } from './fixtures/test'

/**
 * What a role is for is said inside the system, from the declarations the
 * checks run on: on the dashboard of whoever signed
 * in, in the read-only Roles view, and beside the choice where a superuser
 * grants a role.
 */
test.describe('roles, as the admin panel shows them', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('an author’s dashboard says what an author is for and where it works, and nothing of the site’s state', async ({
    context,
    page,
  }) => {
    const author = await auth.createUser({ roles: ['content:author'] })
    await auth.signIn(context, author)
    await page.goto(panel())

    const dashboard = page.locator('[data-role-dashboard]')
    await expect(dashboard).toBeVisible()
    const card = dashboard.locator('[data-role="content:author"]')
    await expect(card).toContainText('Author')
    await expect(card).toContainText('Writes posts and uploads media')
    await expect(card.getByRole('link', { name: 'Posts' })).toBeVisible()
    await expect(dashboard.locator('[data-site-state]')).toHaveCount(0)

    // The Roles view is theirs to read; who holds what is not.
    await dashboard
      .getByRole('link', { name: 'Every role on this site' })
      .click()
    await expect(page).toHaveURL(atPanel('/roles'))
    await expect(page.getByRole('heading', { name: 'Roles' })).toBeVisible()
    await expect(page.locator('[data-role="core:superuser"]')).toContainText(
      'granted from a shell only',
    )
    await expect(page.getByText('Held by:')).toHaveCount(0)
  })

  test('a superuser sees the site’s state, and who holds each role', async ({
    context,
    page,
  }) => {
    const desk = await auth.createUser({ roles: ['content:author'] })
    const superuser = await auth.createAdmin()
    await auth.signIn(context, superuser)

    await page.goto(panel())
    const dashboard = page.locator('[data-role-dashboard]')
    await expect(
      dashboard.locator('[data-role="core:superuser"]'),
    ).toBeVisible()
    await expect(dashboard.locator('[data-site-state]')).toContainText(
      'Grants ending in the next 14 days',
    )

    await page.goto(panel('/roles'))
    const authorRole = page.locator('[data-role="content:author"]')
    await expect(authorRole).toContainText('Held by:')
    await expect(
      authorRole.getByRole('link', { name: desk.email }),
    ).toBeVisible()
    await expect(page.locator('[data-role="content:editor"]')).toContainText(
      'off: shipped, not offered',
    )
  })

  test('granting a role is a choice among the roles on offer, each with what it is for', async ({
    context,
    page,
  }) => {
    const someone = await auth.createUser()
    const superuser = await auth.createAdmin()
    await auth.signIn(context, superuser)

    await page.goto(panel(`/collections/users/${someone.id}`))
    await page.getByRole('button', { name: /Add Grant/i }).click()
    const row = page.locator('#grants-row-0')
    await expect(row.locator('[data-grant-role-description]')).toContainText(
      'Choose a role',
    )

    await row.locator('.rs__control').first().click()
    const options = page.locator('.rs__option')
    await expect(options.filter({ hasText: 'content:author' })).toHaveCount(1)
    // Never from here, and not while it is off.
    await expect(options.filter({ hasText: 'core:superuser' })).toHaveCount(0)
    await expect(options.filter({ hasText: 'content:editor' })).toHaveCount(0)
    await options.filter({ hasText: 'content:author' }).click()
    await expect(row.locator('[data-grant-role-description]')).toContainText(
      'Writes posts and uploads media',
    )

    await page.locator('#action-save').click()
    await expect(page.getByText(/updated successfully/i).first()).toBeVisible()

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: someone.id,
      overrideAccess: true,
    })
    expect(stored.grants).toHaveLength(1)
    expect(stored.grants?.[0]).toMatchObject({
      grantedBy: superuser.id,
      role: 'content:author',
    })

    // Saved, its role is fixed.
    await page.reload()
    await expect(
      page.locator('#grants-row-0 [data-grant-role-description]'),
    ).toContainText('Fixed once saved')
  })

  test('a per-location role is granted with the locations it holds at, and a site-wide one asks for none', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const place = await payload.create({
      collection: 'locations',
      data: { name: `Grant hall ${stamp}`, slug: `grant-hall-${stamp}` },
      overrideAccess: true,
    })
    fixtures.track('locations', place.id)
    const someone = await auth.createUser()
    const superuser = await auth.createAdmin()
    await auth.signIn(context, superuser)

    await page.goto(panel(`/collections/users/${someone.id}`))
    await page.getByRole('button', { name: /Add Grant/i }).click()
    const row = page.locator('#grants-row-0')
    const locations = row.locator('#field-grants__0__locations')
    const chooseRole = async (role: string) => {
      await row.locator('.rs__control').first().click()
      await page.locator('.rs__option').filter({ hasText: role }).click()
    }

    await chooseRole('content:author')
    await expect(locations).toHaveCount(0)
    await chooseRole('reservation:check-in')
    await expect(locations).toBeVisible()
    // The picker loads locations a page at a time: the place is searched for.
    await locations.locator('.rs__control').click()
    await page.keyboard.type(place.name)
    await page.locator('.rs__option').filter({ hasText: place.name }).click()

    await page.locator('#action-save').click()
    await expect(page.getByText(/updated successfully/i).first()).toBeVisible()
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: someone.id,
      overrideAccess: true,
    })
    expect(stored.grants?.[0]).toMatchObject({ role: 'reservation:check-in' })
    expect(stored.grants?.[0]?.locations?.map(String)).toEqual([
      String(place.id),
    ])
  })
})

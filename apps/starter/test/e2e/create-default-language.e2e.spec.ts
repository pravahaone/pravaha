import { AuthFixtures } from './fixtures/auth'
import { Fixtures, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

const REFUSED =
  'Create this document in English first, then add other languages.'

/**
 * A document with an address is created in the site's default language,
 * which serves that address, and other languages are added to it.
 */
test.describe('a document created while the panel shows Spanish', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is refused over the API, and takes Spanish once it is saved in English', async ({
    context,
  }) => {
    await auth.signInAs(context, 'content:administrator')
    const data = {
      _status: 'draft',
      biography: 'Ana kept the archive.',
      name: uniqueSlug('ana'),
    }
    const refused = await context.request.post('/api/biographies?locale=es', {
      data,
    })
    expect(refused.status()).toBe(400)
    expect((await refused.json()).errors[0].message).toBe(REFUSED)

    const created = await context.request.post('/api/biographies', { data })
    expect(created.status()).toBe(201)
    const { id } = (await created.json()).doc
    fixtures.track('biographies', id)
    const spanish = await context.request.patch(
      `/api/biographies/${id}?locale=es`,
      { data: { biography: 'Ana cuidó el archivo.', name: data.name } },
    )
    expect(spanish.status()).toBe(200)
    expect((await spanish.json()).doc.biography).toBe('Ana cuidó el archivo.')
  })

  test('says so on saving an album, and keeps what was typed', async ({
    context,
    page,
  }) => {
    test.slow()
    await auth.signInAsAdmin(context)
    await page.goto('/admin/collections/albums/create?locale=es')
    await page.locator('#field-title').fill('Fiesta de verano')
    await expect(async () => {
      await page.locator('#action-save-draft').click()
      await expect(page.getByText(REFUSED).first()).toBeVisible({
        timeout: 3_000,
      })
    }).toPass()
    await expect(page.locator('#field-title')).toHaveValue('Fiesta de verano')
  })

  test('opens the form of a post in English', async ({ context, page }) => {
    test.slow()
    await auth.signInAsAdmin(context)
    await page.goto('/admin/collections/posts/create?locale=es')
    await page.waitForURL(/\/admin\/collections\/posts\/(?!create)[^/]+$/)
    fixtures.track('posts', page.url().split('/').pop()!)
    await expect(page.locator('.localizer')).toContainText('English')
    await expect(page.locator('#field-title')).toBeVisible()
  })
})

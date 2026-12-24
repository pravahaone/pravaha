import type { Payload } from 'payload'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The panel's "Needs review" notice follows the language a page was first
 * written in, not the site's default one: a page written in Spanish shows
 * the notice on its English side, which nobody has written, and never on
 * its Spanish side.
 */
test.describe('the needs-review notice in the panel', () => {
  const auth = new AuthFixtures()
  const made: (number | string)[] = []
  let payload: Payload

  test.afterAll(async () => {
    for (const id of made) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined)
    }
    await auth.cleanup()
  })

  test('is on the language never written, not on the one the page was written in', async ({
    context,
    page,
  }) => {
    payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const created = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'content', columns: [] }],
        slug: `fuente-${stamp}`,
        // As a page has it that was created in Spanish, before every page
        // was created in the default language.
        sourceLocale: 'es',
        title: `Fuente ${stamp}`,
      },
      draft: false,
      overrideAccess: true,
    })
    made.push(created.id)
    await payload.update({
      collection: 'pages',
      data: { title: `Fuente ${stamp}` },
      id: created.id,
      locale: 'es',
      overrideAccess: true,
    })

    await auth.signInAsAdmin(context)
    const notice = page.getByText(/Needs review: the Español content changed/)
    const source = page.locator('#field-sourceLocale')

    await page.goto(`/admin/collections/pages/${created.id}?locale=en`)
    await expect(source).toHaveValue('es')
    await expect(notice).toBeVisible()

    await page.goto(`/admin/collections/pages/${created.id}?locale=es`)
    await expect(source).toHaveValue('es')
    await expect(page.locator('#field-title')).toHaveValue(`Fuente ${stamp}`)
    await expect(notice).toHaveCount(0)
  })
})

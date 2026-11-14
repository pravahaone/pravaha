import { AuthFixtures } from './fixtures/auth'
import { Fixtures } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * A legal entity's signature in the panel: picked from a file,
 * shown before it is saved, refused when its bytes are not an image the
 * field takes whatever the file is called, and read back after the save,
 * kept encrypted in its row. Who may read it is location's suite.
 */
test.describe('a legal entity’s signature', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  // A transparent 1×1 PNG.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  )

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is picked, refused by its bytes not its name, saved and read back', async ({
    context,
    page,
  }) => {
    await auth.signIn(context, await auth.createAdmin())
    await page.goto(panel('/collections/legal-entities/create'))
    await page.locator('#field-legalName').fill(`Signing ${Date.now()}`)

    const picker = page.getByLabel('Signature', { exact: true })
    const preview = page.getByRole('img', { name: 'Preview' })
    // A refusal is the field's `FieldError`, whose tooltip Payload hides
    // while its field is out of view; a person picks a file in view.
    await picker.scrollIntoViewIfNeeded()
    await picker.setInputFiles({
      buffer: Buffer.from('not an image'),
      mimeType: 'image/png',
      name: 'signature.png',
    })
    await expect(
      page.getByText('Choose a file of one of these types: PNG, JPEG, WEBP.'),
    ).toBeVisible()
    await expect(preview).toHaveCount(0)
    // One byte over the field's 128 KiB is refused before it is read.
    await picker.setInputFiles({
      buffer: Buffer.concat([png, Buffer.alloc(128 * 1024 + 1 - png.length)]),
      mimeType: 'image/png',
      name: 'large.png',
    })
    await expect(page.getByText('The file is over 128 KB.')).toBeVisible()
    await expect(preview).toHaveCount(0)

    await picker.setInputFiles({
      buffer: png,
      mimeType: 'image/png',
      name: 'signature.png',
    })
    await expect(preview).toBeVisible()

    await page.locator('#action-save').click()
    await expect(page).toHaveURL(
      new RegExp(`${panel('/collections/legal-entities')}/[0-9a-f-]{20,}`),
      { timeout: 30_000 },
    )
    fixtures.track('legal-entities', page.url().split('/').pop()!)

    await page.reload()
    await expect(preview).toBeVisible()
  })
})

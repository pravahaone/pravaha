import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * The media library in the panel: an image is filed in a folder, stored
 * without the metadata a phone photo carries, and described in alt text
 * that its uploader writes and whoever manages the library keeps, with a
 * health report for them on the dashboard. The suite runs with no vision
 * provider, so alt text is written by hand and Generate stays off.
 */

const auth = new AuthFixtures()
const created: { media: string[]; folders: string[] } = {
  folders: [],
  media: [],
}

test.afterAll(async () => {
  const payload = await getPayloadClient()
  for (const id of created.media) {
    await payload.delete({ collection: 'media', id, overrideAccess: true })
  }
  for (const id of created.folders.reverse()) {
    await payload.delete({
      collection: 'media-folders',
      id,
      overrideAccess: true,
    })
  }
  await auth.cleanup()
})

/** A 3000 × 2000 JPEG that says where it was taken, written for the file input. */
const photoWithGps = async (dir: string, name: string) => {
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, name)
  writeFileSync(
    file,
    await sharp({
      create: { background: '#6a9a7a', channels: 3, height: 2000, width: 3000 },
    })
      .jpeg()
      .withExif({
        IFD0: { Make: 'E2ECam' },
        IFD3: { GPSLatitude: '41/1 52/1 0/1', GPSLatitudeRef: 'N' },
      })
      .toBuffer(),
  )
  return file
}

const folder = async (name: string, parent?: string) => {
  const payload = await getPayloadClient()
  const doc = await payload.create({
    collection: 'media-folders',
    data: { folder: parent, name } as never,
    overrideAccess: true,
  })
  created.folders.push(String(doc.id))
  return doc
}

test.describe('the media library', () => {
  test('an author adds a photo with its alt text in a folder, and what is stored carries none of its metadata', async ({
    context,
    page,
    request,
  }, testInfo) => {
    const festivals = await folder(uniqueSlug('festivals'))
    const christmas = await folder(
      uniqueSlug('christmas'),
      String(festivals.id),
    )
    const name = `${uniqueSlug('photo')}.jpg`
    const file = await photoWithGps(testInfo.outputPath('uploads'), name)

    const author = await auth.createUser({ roles: ['content:author'] })
    await auth.signIn(context, author)
    await page.goto(panel('/collections/media/create'))
    await page.locator('input[type="file"]').first().setInputFiles(file)

    // Asked for while the file is being added: with no vision provider,
    // nothing can write it later.
    const alt = page.locator('textarea#field-alt')
    await expect(alt).toBeVisible()
    await alt.fill('A green field under a clear sky')

    // Filed from the document's header, through the folder tree.
    await page.getByRole('button', { name: 'None' }).first().click()
    const picker = page.getByRole('dialog')
    await picker.getByText(festivals.name).click()
    await picker.getByRole('checkbox', { name: christmas.name }).check()
    await picker.getByRole('button', { name: 'Confirm' }).click()
    await expect(
      page.getByRole('button', { name: christmas.name }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page).toHaveURL(
      new RegExp(`${panel('/collections/media')}/[0-9a-f-]{20,}`),
      { timeout: 30_000 },
    )

    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'media',
      overrideAccess: true,
      where: { filename: { equals: name } },
    })
    const doc = docs[0]!
    created.media.push(String(doc.id))
    expect(doc.alt).toBe('A green field under a clear sky')
    expect(typeof doc.folder === 'object' ? doc.folder?.id : doc.folder).toBe(
      christmas.id,
    )

    const stored = await request.get(doc.url!)
    expect(stored.status()).toBe(200)
    const bytes = Buffer.from(await stored.body())
    const meta = await sharp(bytes).metadata()
    expect(meta.exif).toBeUndefined()
    expect(bytes.includes(Buffer.from('E2ECam'))).toBe(false)
    expect(Math.max(meta.width!, meta.height!)).toBe(2560)
  })

  test('a saved image keeps its alt text asked for, and with no vision provider Generate stays off', async ({
    context,
    page,
  }, testInfo) => {
    const name = `${uniqueSlug('undescribed')}.jpg`
    const file = await photoWithGps(testInfo.outputPath('uploads'), name)
    const payload = await getPayloadClient()
    const bytes = await sharp(file).toBuffer()
    const doc = await payload.create({
      collection: 'media',
      data: { alt: 'A field' } as never,
      file: { data: bytes, mimetype: 'image/jpeg', name, size: bytes.length },
      overrideAccess: true,
    })
    created.media.push(String(doc.id))

    const administrator = await auth.createUser({
      roles: ['content:administrator'],
    })
    await auth.signIn(context, administrator)
    await page.goto(panel(`/collections/media/${doc.id}`))

    await expect(
      page.getByRole('button', { name: 'Generate alt text' }),
    ).toBeDisabled()

    // Saving the image without it, once the form has taken a change.
    const alt = page.locator('textarea#field-alt')
    await alt.fill('draft')
    await alt.fill('')
    await page.getByRole('button', { name: 'Save' }).click()
    // Refused with an error toast. The field's own message is a tooltip,
    // hidden while the field is outside its scroll container's visible area.
    await expect(
      page.locator('.payload-toast-container .toast-error'),
    ).toBeVisible()
    expect(
      (
        await payload.findByID({
          collection: 'media',
          id: doc.id,
          overrideAccess: true,
        })
      ).alt,
    ).toBe('A field')

    await alt.fill('A green field')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect
      .poll(async () => {
        const saved = await payload.findByID({
          collection: 'media',
          id: doc.id,
          overrideAccess: true,
        })
        return saved.alt
      })
      .toBe('A green field')
  })

  test('whoever manages the library sees the alt-text health on the dashboard, and an author does not', async ({
    browser,
  }) => {
    const administrator = await auth.createUser({
      roles: ['content:administrator'],
    })
    const author = await auth.createUser({ roles: ['content:author'] })

    const managing = await browser.newContext()
    await auth.signIn(managing, administrator)
    const managerPage = await managing.newPage()
    await managerPage.goto(panel())
    await expect(
      managerPage.getByText('Alt text coverage across upload collections.'),
    ).toBeVisible()
    await managing.close()

    const adding = await browser.newContext()
    await auth.signIn(adding, author)
    const authorPage = await adding.newPage()
    await authorPage.goto(panel())
    await expect(authorPage.locator('[data-role-dashboard]')).toBeVisible()
    await expect(
      authorPage.getByText('Alt text coverage across upload collections.'),
    ).toHaveCount(0)
    await adding.close()
  })
})

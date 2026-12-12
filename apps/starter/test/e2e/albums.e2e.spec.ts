import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * The albums in the panel: a photographer adds a photo, which waits for
 * review; whoever keeps the albums says who is in it, approves it and
 * publishes the album, which asks them to confirm that the people in it
 * agreed to be shown. A photo's file is then served to whoever passes its
 * walls, and to nobody else.
 */

const auth = new AuthFixtures()
const created: { albums: string[]; photos: string[] } = {
  albums: [],
  photos: [],
}

test.afterAll(async () => {
  const payload = await getPayloadClient()
  for (const id of created.photos) {
    await payload.delete({
      collection: 'album-photos',
      id,
      overrideAccess: true,
    })
  }
  for (const id of created.albums) {
    await payload.delete({ collection: 'albums', id, overrideAccess: true })
  }
  await auth.cleanup()
})

const jpeg = () =>
  sharp({
    create: { background: '#7a8a6a', channels: 3, height: 800, width: 1200 },
  })
    .jpeg()
    .toBuffer()

const album = async (title: string) => {
  const payload = await getPayloadClient()
  const doc = await payload.create({
    collection: 'albums',
    data: { access: 'member', title } as never,
    overrideAccess: true,
  })
  created.albums.push(String(doc.id))
  return doc
}

test.describe('the albums', () => {
  test('a photographer adds a photo to an album, and it waits for review, seen by members only', async ({
    context,
    page,
  }, testInfo) => {
    const target = await album(uniqueSlug('Harvest supper'))
    const name = `${uniqueSlug('supper')}.jpg`
    const dir = testInfo.outputPath('uploads')
    mkdirSync(dir, { recursive: true })
    const file = path.join(dir, name)
    writeFileSync(file, await jpeg())

    const photographer = await auth.createUser({
      roles: ['content:photographer'],
    })
    await auth.signIn(context, photographer)
    await page.goto(panel('/collections/album-photos/create'))
    await page.locator('input[type="file"]').first().setInputFiles(file)
    await page.locator('textarea#field-alt').fill('Two tables set for supper')

    // The picker loads albums a page at a time: the album is searched for.
    await page.locator('#field-album .rs__control').click()
    await page.keyboard.type(String(target.title))
    await page
      .locator('.rs__option')
      .filter({ hasText: String(target.title) })
      .click()

    // Who may see it and the review are for whoever keeps the albums.
    await expect(
      page.locator('#field-access .rs__control--is-disabled'),
    ).toBeVisible()

    await page.locator('#action-save').click()
    await expect(page).toHaveURL(
      new RegExp(`${panel('/collections/album-photos')}/[0-9a-f-]{20,}`),
      { timeout: 30_000 },
    )

    // The file is stored under a random name, so the photo is found by the
    // id its page opened at, never by the name it was uploaded with.
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'album-photos',
      id: new URL(page.url()).pathname.split('/').pop()!,
      overrideAccess: true,
    })
    created.photos.push(String(stored.id))
    expect(stored.filename).not.toBe(name)
    expect(stored.review?.status).toBe('pending')
    expect(stored.access).toBe('member')
    const uploader = stored.createdBy?.value
    expect(typeof uploader === 'object' ? uploader?.id : uploader).toBe(
      photographer.id,
    )
  })

  test('whoever keeps the albums approves a photo, and publishes its album once they confirm the people in it agreed', async ({
    browser,
    context,
    page,
  }) => {
    const target = await album(uniqueSlug('Spring fair'))
    const payload = await getPayloadClient()
    const bytes = await jpeg()
    const photo = await payload.create({
      collection: 'album-photos',
      data: { album: target.id, alt: 'Stalls under the trees' } as never,
      file: {
        data: bytes,
        mimetype: 'image/jpeg',
        name: `${uniqueSlug('fair')}.jpg`,
        size: bytes.length,
      },
      overrideAccess: true,
    })
    created.photos.push(String(photo.id))

    const keeper = await auth.createUser({ roles: ['content:administrator'] })
    await auth.signIn(context, keeper)

    // The review: who can be recognized, then approval.
    await page.goto(panel(`/collections/album-photos/${photo.id}`))
    await page.locator('#field-people .rs__control').click()
    await page.locator('.rs__option').filter({ hasText: 'Adults only' }).click()
    await page.locator('#field-review__status .rs__control').click()
    await page.locator('.rs__option').filter({ hasText: 'Approved' }).click()
    await page.locator('#action-save').click()
    // The panel has finished with the save before the page is left.
    await expect(page.getByText(/successfully/i).first()).toBeVisible()
    await expect
      .poll(async () => {
        const saved = await payload.findByID({
          collection: 'album-photos',
          id: photo.id,
          overrideAccess: true,
        })
        const by = saved.review?.by
        return [saved.review?.status, typeof by === 'object' ? by?.id : by]
      })
      .toEqual(['approved', keeper.id])

    // The album's wall offers everyone and anyone signed in.
    await page.goto(panel(`/collections/albums/${target.id}`))
    await page.locator('#field-access .rs__control').click()
    await expect(page.locator('.rs__option')).toHaveText([
      'Everyone',
      'Anyone signed in',
    ])
    await page.keyboard.press('Escape')

    // Publishing asks for the confirmation, and keeps who gave it.
    await page.locator('#action-save').click()
    await expect(
      page.getByText('Confirm this before publishing the album.').first(),
    ).toBeVisible()
    await page
      .getByRole('checkbox', { name: /Everyone who can be recognized/ })
      .check()
    await page.locator('#action-save').click()
    await expect(page.getByText(/successfully/i).first()).toBeVisible()
    await expect
      .poll(async () => {
        const saved = await payload.findByID({
          collection: 'albums',
          id: target.id,
          overrideAccess: true,
        })
        const by = saved.consent?.by
        return [saved._status, typeof by === 'object' ? by?.id : by]
      })
      .toEqual(['published', keeper.id])

    // The file: members only, and never kept by a shared cache.
    const url = String(photo.url)
    const signedOut = await browser.newContext()
    const refused = await signedOut.request.get(url, { maxRedirects: 0 })
    expect([401, 403]).toContain(refused.status())
    await signedOut.close()

    const member = await auth.createUser()
    const signedIn = await browser.newContext()
    await auth.signIn(signedIn, member)
    const served = await signedIn.request.get(url, { maxRedirects: 0 })
    expect([200, 302]).toContain(served.status())
    expect(served.headers()['cache-control']).toBe('private, no-store')
    await signedIn.close()
  })
})

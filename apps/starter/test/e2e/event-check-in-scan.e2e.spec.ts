import { writeFile } from 'node:fs/promises'
import { chromium, type Browser } from '@playwright/test'
import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Tickets scanned in the event's desk list.
 * The page opens the camera, reads a ticket's QR, shows its party ticked
 * for the session under way, and checks them in by name with one tap,
 * the camera staying open for the next guest; a ticket for another event
 * is named and nobody on it is checked in. A barcode scanner types the
 * ticket's URL into the list's search and presses Enter: the same party
 * shows under the search, which keeps the focus for the next ticket. The
 * camera is Chromium's fake device playing a still of the ticket's QR, as
 * the server draws it, so the browser's own reader or jsQR reads what a
 * phone would. The endpoint's rules are covered by the package's
 * integration tests.
 */

const WIDTH = 640
const HEIGHT = 480

/**
 * A video the fake camera plays: the QR the server draws for a ticket,
 * centered on white, as two frames of grayscale YUV 4:2:0 (Y4M), which
 * Chromium loops.
 */
const cameraOn = async (qr: Buffer, path: string): Promise<string> => {
  const still = await sharp({
    create: {
      background: '#ffffff',
      channels: 3,
      height: HEIGHT,
      width: WIDTH,
    },
  })
    .composite([
      { gravity: 'center', input: await sharp(qr).resize(360).toBuffer() },
    ])
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const luma = Buffer.alloc(WIDTH * HEIGHT)
  for (let pixel = 0; pixel < WIDTH * HEIGHT; pixel += 1) {
    luma[pixel] = still.data[pixel * still.info.channels]!
  }
  const chroma = Buffer.alloc((WIDTH / 2) * (HEIGHT / 2) * 2, 128)
  const frame = Buffer.concat([Buffer.from('FRAME\n'), luma, chroma])
  await writeFile(
    path,
    Buffer.concat([
      Buffer.from(`YUV4MPEG2 W${WIDTH} H${HEIGHT} F15:1 Ip A1:1 C420jpeg\n`),
      frame,
      frame,
    ]),
  )
  return path
}

/** A browser whose camera is the fake device playing `video`, as the suite's own is launched otherwise. */
const browserFilming = (video: string): Promise<Browser> =>
  chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-video-capture=${video}`,
    ],
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : { channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' }),
  })

test.describe('scanning tickets at the desk', () => {
  // The second test counts the first's arrivals on the list.
  test.describe.configure({ mode: 'serial' })
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  const events: (number | string)[] = []
  let eventId: number | string
  let locationId: number | string
  let otherTitle: string
  let ticketCode: string
  let scannedId: number | string
  let typedCode: string
  let otherCode: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const waiver = await payload.find({
      collection: 'legal-documents',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'liability-waiver' } },
    })
    const stamp = Date.now().toString(36)
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Scan hall ${stamp}`,
        slug: `scan-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    locationId = location.id
    const start = new Date(Date.now() + 60 * 60 * 1000)
    const eventCalled = async (title: string) => {
      const event = await payload.create({
        collection: 'events',
        data: {
          _status: 'published',
          // Checked in hours ahead of the start; the window has its own test.
          checkInOpensMinutesBefore: 24 * 60,
          attendance: 'any-sessions',
          location: location.id,
          sessions: [
            {
              capacity: 10,
              endTime: new Date(
                start.getTime() + 2 * 60 * 60 * 1000,
              ).toISOString(),
              label: 'Evening',
              startTime: start.toISOString(),
            },
          ],
          slug: `${title.toLowerCase().replace(/\s+/g, '-')}`,
          title,
          waiver: waiver.docs[0]!.id,
        } as never,
        overrideAccess: true,
      })
      fixtures.track('events', event.id)
      events.push(event.id)
      return event
    }
    const register = async (event: Awaited<ReturnType<typeof eventCalled>>) => {
      const member = await auth.createUser()
      const registration = await payload.create({
        collection: 'registrations',
        data: {
          customer: member.id,
          event: event.id,
          party: [{ ageGroup: 'adult', name: 'Plus One' }],
          sessions: (event.sessions ?? []).map((session) => ({
            endTime: session.endTime,
            label: session.label,
            session: session.id ?? '',
            startTime: session.startTime,
          })),
          status: 'confirmed',
          waiver: { accepted: true, locale: 'en' },
        } as never,
        overrideAccess: true,
      })
      return { code: registration.ticketCode!, id: registration.id }
    }
    const here = await eventCalled(`Scan event ${stamp}`)
    eventId = here.id
    const scanned = await register(here)
    ticketCode = scanned.code
    scannedId = scanned.id
    typedCode = (await register(here)).code
    otherTitle = `Scan elsewhere ${stamp}`
    otherCode = (await register(await eventCalled(otherTitle))).code
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    for (const event of events) {
      const registrations = await payload.find({
        collection: 'registrations',
        depth: 0,
        limit: 50,
        overrideAccess: true,
        where: { event: { equals: event } },
      })
      for (const registration of registrations.docs)
        fixtures.track('registrations', registration.id)
      const snapshots = await payload.find({
        collection: 'waiver-snapshots',
        depth: 0,
        limit: 5,
        overrideAccess: true,
        where: { event: { equals: event } },
      })
      for (const snapshot of snapshots.docs) {
        fixtures.track('waiver-snapshots', snapshot.id)
      }
    }
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('checks a scanned party in with one tap, and names a ticket for another event', async ({
    request,
  }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL
    const fetchQr = async (code: string) => {
      const answer = await request.get(`/api/registrations/ticket/${code}/qr`)
      expect(answer.ok()).toBe(true)
      return Buffer.from(await answer.body())
    }
    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    const scan = async (browser: Browser, storageState?: string) => {
      const context = await browser.newContext({
        baseURL,
        permissions: ['camera'],
        storageState,
      })
      if (!storageState) await auth.signIn(context, staff)
      const page = await context.newPage()
      const crashes: string[] = []
      page.on('pageerror', (error) => crashes.push(error.message))
      await page.goto(`/en/events/check-in/${eventId}`)
      const dialog = page.getByRole('dialog', { name: 'Scan tickets' })
      // Pressed until the page answers: a press before hydration opens
      // nothing.
      await expect(async () => {
        if (!(await dialog.isVisible())) {
          await page.getByRole('button', { name: 'Scan tickets' }).click()
        }
        await expect(dialog).toBeVisible({ timeout: 2000 })
      }).toPass({ timeout: 30_000 })
      return { context, crashes, dialog, page }
    }

    // A ticket for this event: its party, ticked for the session under way.
    const here = await browserFilming(
      await cameraOn(
        await fetchQr(ticketCode),
        testInfo.outputPath('here.y4m'),
      ),
    )
    const state = testInfo.outputPath('staff.json')
    try {
      const { context, crashes, dialog, page } = await scan(here)
      await context.storageState({ path: state })
      const admit = dialog.getByRole('button', { name: 'Check in 2 people' })
      await expect(admit).toBeVisible({ timeout: 20_000 })
      await expect(
        dialog.getByRole('checkbox', { name: 'Plus One' }),
      ).toBeChecked()
      await admit.click()
      await expect(
        dialog.getByRole('status').filter({ hasText: 'Checked in:' }),
      ).toContainText('Plus One')
      // The camera stays open: the same ticket, still in front of it, is
      // read again shortly and shows everyone in.
      await expect(
        dialog.getByText('Everyone on this registration is in.'),
      ).toBeVisible({ timeout: 20_000 })
      await dialog.getByRole('button', { name: 'Not now' }).click()
      await page.keyboard.press('Escape')
      await expect(page.getByText('2 of 4 in')).toBeVisible()
      expect(crashes).toEqual([])
      await context.close()
    } finally {
      await here.close()
    }

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'registrations',
      depth: 0,
      id: scannedId,
      overrideAccess: true,
    })
    expect(stored.checkIns).toHaveLength(2)

    // A ticket for another event is named, and nobody on it is checked in
    // from this event's desk.
    const elsewhere = await browserFilming(
      await cameraOn(
        await fetchQr(otherCode),
        testInfo.outputPath('elsewhere.y4m'),
      ),
    )
    try {
      const { context, crashes, dialog } = await scan(elsewhere, state)
      await expect(
        dialog.getByText(`This ticket is for another event: ${otherTitle}.`),
      ).toBeVisible({ timeout: 20_000 })
      await expect(
        dialog.getByRole('button', { name: /^Check in/ }),
      ).toHaveCount(0)
      await expect(
        dialog.getByRole('link', { name: 'Open the desk screen' }),
      ).toHaveAttribute('href', `/en/events/check-in/${otherCode}`)
      expect(crashes).toEqual([])
      await context.close()
    } finally {
      await elsewhere.close()
    }
  })

  test('opens a ticket a barcode scanner types into the search, and keeps the search for the next', async ({
    context,
    page,
  }) => {
    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto(`/en/events/check-in/${eventId}`)
    const search = page.getByRole('searchbox')
    // Typed until the list answers: before hydration the text sits in the
    // field and nothing reads it.
    await expect(async () => {
      await search.fill('')
      await search.fill('nobody-here')
      await expect(page.getByText('Nobody matches.')).toBeVisible({
        timeout: 2000,
      })
    }).toPass({ timeout: 30_000 })

    // Something that is not a ticket says so, and opens nothing.
    await search.fill('https://example.org/events/check-in/RSV-NOT-A-TICKET')
    await search.press('Enter')
    await expect(
      page
        .getByText(
          'That code is not a ticket. Try another, or type the desk code.',
        )
        // Said twice by the status: once aloud, once on screen.
        .last(),
    ).toBeVisible()

    // The scanner types the ticket's URL as its QR carries it, then Enter.
    await search.fill(`http://localhost:3000/events/check-in/${typedCode}`)
    await search.press('Enter')
    const admit = page.getByRole('button', { name: 'Check in 2 people' })
    await expect(admit).toBeVisible()
    await expect(search).toBeFocused()
    await expect(search).toHaveValue('')
    await admit.click()
    await expect(
      page.getByText(/^Checked in: .+ and Plus One\.$/).last(),
    ).toBeVisible()
    await expect(search).toBeFocused()
    await expect(page.getByText('4 of 4 in')).toBeVisible()
  })
})

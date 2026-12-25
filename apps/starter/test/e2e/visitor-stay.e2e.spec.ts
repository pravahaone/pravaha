import { mailSink } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/** Cloudflare's dummy token, which the always-pass test secret the server verifies with accepts. */
const CAPTCHA_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'

/**
 * A visitor's stay, opened by the link its mails carry: asked for with no account, or booked with a registration on an
 * event's page, it opens with no session from the mail, shows where it
 * stands, and cancels while there is still time. The rules (the key, the
 * window, a bed paid online) are covered by the package's integration
 * tests.
 */
test.describe('a visitor’s stay by its link', () => {
  const fixtures = new Fixtures()
  let houseId: number | string
  let houseName: string
  let stayTypeId: number | string
  let waiverId: number | string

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
    houseName = `Visitor house ${stamp}`
    const house = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: houseName,
        slug: `visitor-house-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', house.id)
    houseId = house.id
    const stayType = await payload.create({
      collection: 'stay-types',
      data: {
        active: true,
        duration: 60,
        name: `Visitor night ${stamp}`,
        pricing: {
          amount: 4000,
          currency: 'usd',
          mode: 'fixed',
          settlement: 'on-arrival',
          unit: 'per-party-per-night',
        },
        waiver: waiver.docs[0]!.id,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('stay-types', stayType.id)
    stayTypeId = stayType.id
    waiverId = waiver.docs[0]!.id
    const room = await payload.create({
      collection: 'stay-rooms',
      data: {
        active: true,
        location: house.id,
        name: `Visitor room ${stamp}`,
        services: [stayType.id],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('stay-rooms', room.id)
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('is booked with a registration on the event’s page, with the party', async ({
    page,
  }) => {
    await stubTurnstile(page)
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const start = new Date(Date.now() + 40 * 86_400_000)
    start.setUTCHours(15, 0, 0, 0)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'whole-event',
        location: houseId,
        lodging: {
          nights: 'fixed',
          offer: 'optional',
          stayTypes: [stayTypeId],
        },
        sessions: [
          {
            capacity: 10,
            endTime: new Date(start.getTime() + 3 * 3_600_000).toISOString(),
            startTime: start.toISOString(),
          },
        ],
        slug: `workshop-${stamp}`,
        title: `Workshop ${stamp}`,
        waiver: waiverId,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)

    const email = `bunking-${stamp}@example.test`
    await page.goto(`/en/events/workshop-${stamp}`)
    await page.getByLabel('Your name').fill('Bea Bunker')
    await page.getByLabel('Email address').fill(email)
    await page.getByRole('checkbox', { name: /^I need a bed/ }).check()
    await expect(page.getByText(/^Nights: /)).toBeVisible()
    await page.getByRole('button', { name: '+ Add accompanying guest' }).click()
    await page.getByLabel('Full name').fill('Bunkmate')
    await page.getByLabel('Age group').selectOption('adult')
    await page.getByRole('checkbox', { name: /^I accept/ }).check()
    await page.getByRole('button', { name: 'Register' }).click()
    await expect(
      page.locator('[data-slot="alert-description"]').filter({
        hasText: `We sent the details to ${email}: your ticket, or your place on the waitlist, and how to pay where payment is due.`,
      }),
    ).toBeVisible()

    const placed = await payload.find({
      collection: 'registrations',
      depth: 0,
      overrideAccess: true,
      where: { 'guest.email': { equals: email } },
    })
    const registration = placed.docs[0]!
    fixtures.track('registrations', registration.id)
    const stayId =
      typeof registration.reservation === 'object'
        ? registration.reservation?.id
        : registration.reservation
    expect(stayId).toBeTruthy()
    fixtures.track('reservations', stayId!)
    const stay = await payload.findByID({
      collection: 'reservations',
      depth: 0,
      id: stayId!,
      overrideAccess: true,
    })
    expect(stay.party?.map((row) => row.name)).toEqual(['Bunkmate'])
    expect(stay.guestCount).toBe(2)
    const snapshots = await payload.find({
      collection: 'waiver-snapshots',
      depth: 0,
      limit: 5,
      overrideAccess: true,
      where: { event: { equals: event.id } },
    })
    for (const snapshot of snapshots.docs) {
      fixtures.track('waiver-snapshots', snapshot.id)
    }

    // The bed's mail points at its page, as a stay asked for on its own does.
    await expect
      .poll(() =>
        mailSink
          .all(email)
          .some((sent) =>
            sent.text.includes(`/en/stays/${String(stayId)}?key=`),
          ),
      )
      .toBe(true)
  })

  test('is booked on the guest’s own dates, which the fields hold to the days a stay may take', async ({
    page,
  }) => {
    await stubTurnstile(page)
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    // Well clear of the other cases' nights: the house has one room.
    const start = new Date(Date.now() + 60 * 86_400_000)
    start.setUTCHours(15, 0, 0, 0)
    const session = (days: number) => ({
      capacity: 10,
      endTime: new Date(
        start.getTime() + days * 86_400_000 + 3 * 3_600_000,
      ).toISOString(),
      startTime: new Date(start.getTime() + days * 86_400_000).toISOString(),
    })
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'whole-event',
        location: houseId,
        lodging: {
          nights: 'extendable',
          offer: 'optional',
          stayTypes: [stayTypeId],
        },
        sessions: [session(0), session(1)],
        slug: `weekend-${stamp}`,
        title: `Weekend ${stamp}`,
        waiver: waiverId,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)

    const email = `own-dates-${stamp}@example.test`
    await page.goto(`/en/events/weekend-${stamp}`)
    await page.getByLabel('Your name').fill('Dana Dates')
    await page.getByLabel('Email address').fill(email)
    await page.getByRole('checkbox', { name: /^I need a bed/ }).check()
    const checkIn = page.getByLabel('Check-in')
    const checkOut = page.getByLabel('Check-out')
    // The fields open on the event's own nights: its two days and the next.
    const first = await checkIn.inputValue()
    const day = (offset: number) =>
      new Date(Date.parse(`${first}T00:00:00Z`) + offset * 86_400_000)
        .toISOString()
        .slice(0, 10)
    await expect(checkOut).toHaveValue(day(2))
    // Arrival: not after the day of the last session, and not in the past.
    await expect(checkIn).toHaveAttribute('max', day(1))
    expect(
      Date.parse(`${(await checkIn.getAttribute('min')) ?? ''}T00:00:00Z`),
    ).toBeLessThan(Date.parse(`${first}T00:00:00Z`))
    // Departure: after the arrival, and no more than the longest stay on.
    await expect(checkOut).toHaveAttribute('min', day(1))
    await expect(checkOut).toHaveAttribute('max', day(30))

    // Two days early, and gone before the second night.
    await checkIn.fill(day(-2))
    // The departure now only has to reach the first session's day.
    await expect(checkOut).toHaveAttribute('min', day(0))
    await checkOut.fill(day(1))
    await page.getByRole('checkbox', { name: /^I accept/ }).check()
    await page.getByRole('button', { name: 'Register' }).click()
    await expect(
      page.locator('[data-slot="alert-description"]').filter({
        hasText: `We sent the details to ${email}`,
      }),
    ).toBeVisible()

    const placed = await payload.find({
      collection: 'registrations',
      depth: 0,
      overrideAccess: true,
      where: { 'guest.email': { equals: email } },
    })
    const registration = placed.docs[0]!
    fixtures.track('registrations', registration.id)
    const stayId =
      typeof registration.reservation === 'object'
        ? registration.reservation?.id
        : registration.reservation
    expect(stayId).toBeTruthy()
    fixtures.track('reservations', stayId!)
    const snapshots = await payload.find({
      collection: 'waiver-snapshots',
      depth: 0,
      limit: 5,
      overrideAccess: true,
      where: { event: { equals: event.id } },
    })
    for (const snapshot of snapshots.docs) {
      fixtures.track('waiver-snapshots', snapshot.id)
    }
    // Three nights, at the stay type's price for the party by the night.
    const stay = await payload.findByID({
      collection: 'reservations',
      depth: 0,
      id: stayId!,
      overrideAccess: true,
    })
    expect(stay.payment?.amountAgreed).toBe(3 * 4000)
  })

  test('opens from its mail with no session, and cancels', async ({ page }) => {
    const email = `visitor-stay-${Date.now().toString(36)}@example.test`
    const start = new Date(Date.now() + 30 * 86_400_000)
    const asked = await page.request.post('/api/reservations/request', {
      data: {
        endTime: new Date(start.getTime() + 2 * 86_400_000).toISOString(),
        guest: { email, name: 'Vera Visitor' },
        locale: 'en',
        locationId: houseId,
        party: [],
        startTime: start.toISOString(),
        waiverAccepted: true,
      },
      headers: { 'x-captcha-response': CAPTCHA_TOKEN },
    })
    expect(asked.status()).toBe(201)
    const { id } = (await asked.json()) as { id: number | string }
    fixtures.track('reservations', id)

    const mail = await mailSink.waitFor(email)
    const link = /https?:\/\/\S+\/en\/stays\/\S+\?key=[\w-]+/.exec(
      mail.text,
    )?.[0]
    expect(link).toContain(`/en/stays/${String(id)}?key=`)
    // The stay's id alone opens nothing, and another key finds no stay.
    expect((await page.goto(`/en/stays/${String(id)}`))?.status()).toBe(404)
    await page.goto(`/en/stays/${String(id)}?key=not-its-key`)
    // A refused key is said at once, not after the read's retries.
    await expect(
      page.getByText('This link opens no reservation.', { exact: false }),
    ).toBeVisible()

    await page.goto(link!)
    await expect(page.getByText('Your reservation').first()).toBeVisible()
    await expect(page.getByText(houseName)).toBeVisible()
    await expect(page.getByText('Awaiting approval')).toBeVisible()

    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Yes, cancel it' }).click()
    await expect(page.getByText('Canceled', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'reservations',
      depth: 0,
      id,
      overrideAccess: true,
    })
    expect(stored.status).toBe('cancelled')
  })
})

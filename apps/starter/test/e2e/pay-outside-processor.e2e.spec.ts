import { AuthFixtures, mailSink } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

// The rows are fields and the sentences the platform's.
const ZELLE = 'Send by Zelle to giving@example.test.'
const CHECK = 'Make your check payable to Example Organization.'

/**
 * A booking settled outside the processor: the
 * member may say how they mean to pay, and their account page then shows
 * what is owing with the organization's instructions for that method, or
 * for every method when they said nothing. A registration is shown them
 * at once; a stay once a coordinator has confirmed it. The mails, the
 * reminder and the desk's filter are covered by the package's integration
 * tests.
 */
test.describe('paying outside the processor', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let previousMethods: unknown
  let eventId: number | string
  let eventTitle: string
  let locationId: number | string
  let locationName: string
  let waiverId: number | string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const current = await payload.findGlobal({
      slug: 'payment-instructions',
      depth: 0,
      locale: 'all',
      overrideAccess: true,
    })
    previousMethods = current.methods ?? []
    await payload.updateGlobal({
      slug: 'payment-instructions',
      data: {
        methods: [
          { handle: 'giving@example.test', method: 'zelle' },
          { method: 'check', payee: 'Example Organization' },
        ],
      },
      locale: 'en',
      overrideAccess: true,
    })

    const waiver = await payload.find({
      collection: 'legal-documents',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'liability-waiver' } },
    })
    waiverId = waiver.docs[0]!.id
    const stamp = Date.now().toString(36)
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Pay hall ${stamp}`,
        slug: `pay-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    locationId = location.id
    locationName = location.name
    eventTitle = `Pay event ${stamp}`
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        pricing: {
          amount: 2500,
          currency: 'usd',
          mode: 'fixed',
          settlement: 'on-arrival',
          unit: 'per-person',
        },
        sessions: [
          {
            capacity: 10,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Morning',
            startTime: start.toISOString(),
          },
        ],
        slug: `pay-event-${stamp}`,
        title: eventTitle,
        waiver: waiverId,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    eventId = event.id
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload.updateGlobal({
      slug: 'payment-instructions',
      data: { methods: previousMethods } as never,
      locale: 'all',
      overrideAccess: true,
    })
    const registrations = await payload.find({
      collection: 'registrations',
      depth: 0,
      limit: 50,
      overrideAccess: true,
      where: { event: { equals: eventId } },
    })
    for (const registration of registrations.docs)
      fixtures.track('registrations', registration.id)
    const snapshots = await payload.find({
      collection: 'waiver-snapshots',
      depth: 0,
      limit: 5,
      overrideAccess: true,
      where: { event: { equals: eventId } },
    })
    for (const snapshot of snapshots.docs) {
      fixtures.track('waiver-snapshots', snapshot.id)
    }
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('a registration says how it will pay and is shown that method', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser({ named: true })
    await auth.signIn(context, member)

    await page.goto(`/en/account/registrations?event=${eventId}`)
    await expect(page.locator('#registration-event')).toHaveValue(
      String(eventId),
    )
    // Only the methods the organization wrote instructions for are offered.
    const payBy = page.getByLabel('How will you pay?')
    await expect(payBy.getByRole('option')).toHaveText([
      'I will decide later',
      'Zelle',
      'Check',
    ])
    await payBy.selectOption('check')
    await page.getByRole('checkbox', { name: /Morning/ }).check()
    await page.getByRole('checkbox', { name: /I accept/ }).check()
    await page.getByRole('button', { name: 'Register', exact: true }).click()
    // The registration writes its rows and queues its mail before it answers.
    await expect(page.getByText('Registration confirmed.').first()).toBeVisible(
      { timeout: 15_000 },
    )

    const row = page.getByRole('listitem').filter({ hasText: eventTitle })
    await expect(row).toContainText('$25.00 to pay')
    await expect(row).toContainText(CHECK)
    await expect(row).not.toContainText(ZELLE)

    const payload = await getPayloadClient()
    const stored = await payload.find({
      collection: 'registrations',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: {
        and: [
          { event: { equals: eventId } },
          { customer: { equals: member.id } },
        ],
      },
    })
    expect(stored.docs[0]!.payment).toMatchObject({
      declaredMethod: 'check',
      settlement: 'on-arrival',
      status: 'due',
    })
  })

  test('a registration reports the Zelle it sent, stops owing on the page, and takes it back', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser({ named: true })
    await auth.signIn(context, member)
    await page.goto(`/en/account/registrations?event=${eventId}`)
    await expect(page.locator('#registration-event')).toHaveValue(
      String(eventId),
    )
    await page.getByRole('checkbox', { name: /Morning/ }).check()
    await page.getByRole('checkbox', { name: /I accept/ }).check()
    await page.getByRole('button', { name: 'Register', exact: true }).click()
    // The registration writes its rows and queues its mail before it answers.
    await expect(page.getByText('Registration confirmed.').first()).toBeVisible(
      { timeout: 15_000 },
    )

    const row = page.getByRole('listitem').filter({ hasText: eventTitle })
    await row.getByText('Paid by Zelle or check?').click()
    await expect(row.getByLabel('Amount sent')).toHaveValue('25')
    const reference = `CTI${Date.now().toString(36)}`.slice(0, 12)
    await row.getByLabel('Transaction number').fill(reference)
    await row.getByRole('button', { name: 'Tell us', exact: true }).click()
    await expect(row).toContainText(`You told us you sent $25.00 by Zelle on`)
    await expect(row).toContainText(`transaction ${reference}`)
    await expect(row).not.toContainText(ZELLE)

    const payload = await getPayloadClient()
    const stored = async () =>
      (
        await payload.find({
          collection: 'registrations',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          where: {
            and: [
              { event: { equals: eventId } },
              { customer: { equals: member.id } },
            ],
          },
        })
      ).docs[0]!
    expect((await stored()).payment).toMatchObject({ status: 'reported' })
    const report = (await stored()).payment?.report

    await row.getByRole('button', { name: 'Take it back', exact: true }).click()
    await expect(row).toContainText('$25.00 to pay')
    await expect(row.getByText('Paid by Zelle or check?')).toBeVisible()
    expect((await stored()).payment).toMatchObject({
      report: null,
      status: 'due',
    })
    if (report) {
      fixtures.track(
        'payment-reports',
        typeof report === 'object' ? report.id : report,
      )
    }
  })

  test('a registration that waits for staff confirmation is told so, and how to pay', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const title = `Vouch event ${stamp}`
    const start = new Date(Date.now() + 35 * 24 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: locationId,
        pricing: {
          amount: 4000,
          currency: 'usd',
          mode: 'fixed',
          requiresStaffConfirmation: true,
          settlement: 'on-arrival',
          unit: 'per-person',
        },
        sessions: [
          {
            capacity: 4,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Evening',
            startTime: start.toISOString(),
          },
        ],
        slug: `vouch-event-${stamp}`,
        title,
        waiver: waiverId,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)

    const member = await auth.createUser({ named: true })
    await auth.signIn(context, member)
    await page.goto(`/en/account/registrations?event=${event.id}`)
    await expect(page.locator('#registration-event')).toHaveValue(
      String(event.id),
    )
    // Said before they register, not after.
    await expect(page.getByText('holds no place until then')).toBeVisible()
    await page.getByRole('checkbox', { name: /Evening/ }).check()
    await page.getByRole('checkbox', { name: /I accept/ }).check()
    await page.getByRole('button', { name: 'Register', exact: true }).click()
    await expect(page.getByText('Registration received.').first()).toBeVisible()

    const row = page.getByRole('listitem').filter({ hasText: title })
    await expect(row).toContainText('Awaiting confirmation')
    // A ticket is for a registration that holds a place.
    await expect(row.getByRole('link', { name: 'Ticket' })).toHaveCount(0)
    await expect(row).toContainText('$40.00 to pay')
    await expect(row).toContainText(ZELLE)

    const stored = await payload.find({
      collection: 'registrations',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { event: { equals: event.id } },
    })
    expect(stored.docs[0]!.status).toBe('pending')
    fixtures.track('registrations', stored.docs[0]!.id)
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
  })

  test('a stay is shown how to pay once it is confirmed', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const room = await payload.create({
      collection: 'stay-rooms',
      data: {
        active: true,
        location: locationId,
        name: `Pay room ${stamp}`,
        quantity: 1,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('stay-rooms', room.id)
    const stayType = await payload.create({
      collection: 'stay-types',
      data: {
        active: true,
        duration: 1_440,
        durationType: 'flexible',
        name: `Pay stay ${stamp}`,
        waiver: waiverId,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('stay-types', stayType.id)

    const member = await auth.createUser()
    const start = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000)
    const stay = await payload.create({
      collection: 'reservations',
      data: {
        customer: member.id,
        endTime: new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        party: [],
        payment: {
          amountAgreed: 6000,
          currency: 'usd',
          settlement: 'on-arrival',
        },
        purpose: 'family-visit',
        resource: room.id,
        service: stayType.id,
        startTime: start.toISOString(),
        status: 'pending',
        waiverAccepted: true,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('reservations', stay.id)

    await auth.signIn(context, member)
    await page.goto('/en/account/reservations')
    // The member's one stay, by its location; a room is staff's to read,
    // so not by its name.
    const row = page.getByRole('listitem').filter({ hasText: '$60.00' })
    await expect(row).toContainText('Awaiting approval')
    await expect(row).toContainText(locationName)
    await expect(row).not.toContainText('Location TBD')
    // Nothing is owed while a coordinator may still decline it.
    await expect(row).not.toContainText('to pay.')

    const admin = await auth.createAdmin()
    await payload.update({
      collection: 'reservations',
      id: stay.id,
      data: { status: 'confirmed' } as never,
      user: await payload.findByID({
        collection: 'users',
        id: admin.id,
        depth: 0,
        overrideAccess: true,
      }),
      overrideAccess: true,
    })

    await page.reload()
    await expect(row).toContainText('Confirmed')
    // No method was declared, so every method's instructions are shown.
    await expect(row).toContainText('$60.00 to pay')
    await expect(row).toContainText(ZELLE)
    await expect(row).toContainText(CHECK)
  })

  test('an order paid at pickup is placed at a location an admin opened, and shown how to pay', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    // An admin turns pickup on through the API, as the panel does: the
    // checkout, built ahead, is rebuilt with the location in its picker.
    await auth.signInAsAdmin(context)
    const opened = await context.request.patch(`/api/locations/${locationId}`, {
      data: { offersPickup: true },
    })
    expect(opened.ok()).toBe(true)
    await context.clearCookies()

    const product = await fixtures.product({
      price: 1250,
      title: `Pickup book ${Date.now().toString(36)}`,
    })
    const member = await auth.createUser()
    const cart = await payload.create({
      collection: 'carts',
      data: {
        customer: member.id,
        items: [{ product: product.id, quantity: 1 }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', cart.id)

    try {
      await auth.signIn(context, member)
      await page.goto('/en/store/checkout')
      await page.getByRole('radio', { name: 'Pick up in person' }).click()
      await page.getByLabel('Pick up at').click()
      await page.getByRole('option', { name: locationName }).click()
      await page.getByRole('radio', { name: 'When I collect it' }).check()
      await page
        .getByRole('checkbox', { name: /accept the terms of use/ })
        .check()
      await page.getByRole('button', { name: 'Place order' }).click()
      await page.waitForURL(/\/en\/account\/orders\?placed=/)

      // The order's own row, which lists its items as a list of its own.
      const row = page
        .getByRole('listitem')
        .filter({ hasText: product.title })
        .filter({ has: page.getByRole('button', { name: 'Details' }) })
      await expect(row).toContainText('To pay at pickup')
      await row.getByRole('button', { name: 'Details' }).click()
      await expect(row).toContainText(/To pay when you collect it: \$\d/)
      await expect(row).toContainText(ZELLE)
      await expect(row).toContainText(CHECK)
    } finally {
      const orders = await payload.find({
        collection: 'orders',
        depth: 0,
        limit: 5,
        overrideAccess: true,
        where: { customer: { equals: member.id } },
      })
      for (const order of orders.docs) fixtures.track('orders', order.id)
      const transactions = await payload.find({
        collection: 'transactions',
        depth: 0,
        limit: 5,
        overrideAccess: true,
        where: { customer: { equals: member.id } },
      })
      for (const row of transactions.docs) {
        fixtures.track('transactions', row.id)
      }
    }
  })

  test('a visitor with no account orders for pickup, and the order opens from the link its mail carries', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    await auth.signInAsAdmin(context)
    const opened = await context.request.patch(`/api/locations/${locationId}`, {
      data: { offersPickup: true },
    })
    expect(opened.ok()).toBe(true)
    await context.clearCookies()

    const product = await fixtures.product({
      price: 900,
      title: `Guest pickup book ${Date.now().toString(36)}`,
    })
    const email = `guest-buyer-${Date.now().toString(36)}@example.test`
    try {
      // The cart is the plugin's, opened with no account and held by its
      // secret in the browser.
      const { slug } = await payload.findByID({
        collection: 'products',
        depth: 0,
        id: product.id,
        overrideAccess: true,
      })
      // The checkout asks a guest for the page's challenge.
      await stubTurnstile(page)
      await page.goto(`/en/store/products/${slug}`)
      await page.getByRole('button', { name: /add to cart/i }).click()
      await expect(
        page
          .locator('[data-slot="alert-description"]')
          .filter({ hasText: 'Added to your cart.' }),
      ).toBeVisible()

      await page.goto('/en/store/checkout')
      await page.getByLabel('Email').fill(email)
      await page.getByLabel('Name (optional)').fill('Greta Guest')
      await page.getByRole('radio', { name: 'Pick up in person' }).click()
      await page.getByLabel('Pick up at').click()
      await page.getByRole('option', { name: locationName }).click()
      await page.getByRole('radio', { name: 'When I collect it' }).check()
      await page
        .getByRole('checkbox', { name: /accept the terms of use/ })
        .check()
      await page.getByRole('button', { name: 'Place order' }).click()
      await page.waitForURL(/\/en\/store\/orders\/[^/?]+\?key=/)

      const row = page
        .getByRole('listitem')
        .filter({ hasText: product.title })
        .filter({ has: page.getByRole('button', { name: 'Details' }) })
      await expect(row).toContainText('To pay at pickup')
      // A guest's order page opens with its details shown.
      await expect(
        row.getByRole('button', { name: 'Hide details' }),
      ).toBeVisible()
      await expect(row).toContainText(ZELLE)

      // The confirmation goes to the address given, and its link opens the
      // order again with no session; no account was made.
      const mail = await mailSink.waitFor(email)
      expect(mail.subject).toMatch(/^Order \S+ confirmed$/)
      const link = /https?:\/\/\S+\/store\/orders\/\S+\?key=\S+/.exec(
        mail.text,
      )?.[0]
      expect(link).toBeTruthy()
      await context.clearCookies()
      await page.goto(link!)
      await expect(
        page.getByRole('listitem').filter({ hasText: product.title }).first(),
      ).toBeVisible()
      const accounts = await payload.count({
        collection: 'users',
        overrideAccess: true,
        where: { email: { equals: email } },
      })
      expect(accounts.totalDocs).toBe(0)
    } finally {
      const orders = await payload.find({
        collection: 'orders',
        depth: 0,
        limit: 5,
        overrideAccess: true,
        where: { customerEmail: { equals: email } },
      })
      for (const order of orders.docs) fixtures.track('orders', order.id)
      const transactions = await payload.find({
        collection: 'transactions',
        depth: 0,
        limit: 5,
        overrideAccess: true,
        where: { customerEmail: { equals: email } },
      })
      for (const row of transactions.docs) {
        fixtures.track('transactions', row.id)
      }
    }
  })
})

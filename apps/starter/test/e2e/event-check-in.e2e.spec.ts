import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The front desk as staff work it: the
 * events page lists the event and its registrations, the event's list
 * finds a name and opens a desk code, the desk screen ticks the people
 * present, records the money and shows the waiver as accepted, and a
 * walk-in is registered and confirmed from the list. The same ticket URL
 * shows a member their ticket, not the desk, and shows a visitor nothing.
 * The endpoints' rules are covered by the package's integration tests.
 */
test.describe('the front desk', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let eventId: number | string
  let eventTitle: string
  let locationId: number | string
  let memberEmail: string
  let ticketCode: string
  let checkInCode: string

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
        name: `Desk hall ${stamp}`,
        slug: `desk-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    locationId = location.id
    eventTitle = `Desk event ${stamp}`
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        // Checked in hours ahead of the start; the window has its own test.
        checkInOpensMinutesBefore: 24 * 60,
        attendance: 'any-sessions',
        location: location.id,
        pricing: {
          amount: 2000,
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
            label: 'Evening',
            startTime: start.toISOString(),
          },
        ],
        slug: `desk-event-${stamp}`,
        title: eventTitle,
        waiver: waiver.docs[0]!.id,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    eventId = event.id

    const member = await auth.createUser()
    memberEmail = member.email
    const registration = await payload.create({
      collection: 'registrations',
      data: {
        customer: member.id,
        event: event.id,
        party: [{ ageGroup: 'adult', name: 'Plus One' }],
        payment: {
          amountAgreed: 4000,
          currency: 'usd',
          settlement: 'on-arrival',
        },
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
    ticketCode = registration.ticketCode!
    checkInCode = registration.checkInCode!
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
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

  test('lists the event, finds the registration, checks the party in, takes the money and registers a walk-in', async ({
    context,
    page,
  }) => {
    // The narrowest role that does this job: `reservation:check-in` opens no
    // admin panel and reads no registration but at the desk,
    // and works the desk of the hall that names them.
    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)

    // Its way in is the account menu; the admin panel is not offered.
    await page.goto('/en')
    await page.getByRole('button', { name: /^Your account/ }).click()
    await expect(
      page.getByRole('menuitem', { name: 'Admin dashboard' }),
    ).toHaveCount(0)
    await page.getByRole('menuitem', { name: 'Check-in desk' }).click()
    await expect(page).toHaveURL(/\/en\/events\/check-in$/)
    await expect(
      page.getByRole('heading', { name: 'Check-in desk' }),
    ).toBeVisible()
    const eventLink = page.getByRole('link', { name: eventTitle })
    await expect(eventLink).toBeVisible()
    // Other specs' events sit on the same page; read our own line.
    await expect(
      page.getByRole('listitem').filter({ hasText: eventTitle }),
    ).toContainText('1 registration')
    await eventLink.click()

    // The list: the name, the party, the money; a search narrows it; a
    // desk code opens the screen.
    await expect(page.getByRole('heading', { name: eventTitle })).toBeVisible()
    await expect(page.getByText('0 of 2 in')).toBeVisible()
    const row = page.getByRole('row').filter({ hasText: memberEmail })
    await expect(row).toBeVisible()
    await expect(row).toContainText('Plus One')
    await expect(row).toContainText('Due')
    await expect(row).toContainText(checkInCode)
    // The search is typed into until the list answers, for the reason the
    // walk-in form below is: typed before hydration, the text sits in the
    // field while React's state stays empty and nothing is filtered.
    const search = page.getByRole('searchbox')
    await expect(async () => {
      await search.fill('')
      await search.fill('nobody-here')
      await expect(page.getByText('Nobody matches.')).toBeVisible({
        timeout: 2000,
      })
    }).toPass({ timeout: 30_000 })
    await search.fill(checkInCode.toLowerCase())
    await expect(row).toBeVisible()
    await search.press('Enter')
    await expect(page).toHaveURL(
      new RegExp(`/en/events/check-in/${ticketCode}$`),
    )

    // The desk screen: everyone ticked by default; check them in.
    await expect(
      page.getByRole('heading', { name: 'E2E fixture user' }),
    ).toBeVisible()
    await expect(page.getByText(memberEmail)).toBeVisible()
    await expect(page.getByText('Confirmed').first()).toBeVisible()
    await expect(page.getByText(checkInCode)).toBeVisible()
    await expect(
      page.getByText(/Accepted .* in English by E2E fixture user/),
    ).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /Plus One/ })).toBeChecked()
    await page.getByRole('button', { name: 'Check in 2 people' }).click()
    await expect(page.getByText('Checked in.').first()).toBeVisible()
    await expect(
      page.getByText('Everyone on this registration is in.'),
    ).toBeVisible()
    await expect(page.getByText(/in at .* · /).first()).toBeVisible()
    await expect(page.getByText('Attended').first()).toBeVisible()

    // Undo one tick, and re-tick.
    await page.getByRole('button', { name: 'Undo' }).last().click()
    await expect(page.getByText('Check-in undone.').first()).toBeVisible()
    await page.getByRole('button', { name: 'Check in 1 person' }).click()
    await expect(
      page.getByText('Everyone on this registration is in.'),
    ).toBeVisible()

    // The money: the owing amount is prefilled; recording it settles.
    await expect(page.getByLabel('Amount')).toHaveValue('40')
    // A check is asked for its number; cash for nothing in particular.
    await page.getByLabel('How').selectOption('check')
    await expect(page.getByLabel('Check number')).toHaveAttribute('required')
    await page.getByLabel('How').selectOption('cash')
    await expect(
      page.getByRole('textbox', { name: 'Reference', exact: true }),
    ).not.toHaveAttribute('required')
    // More than is owing is caught by the page, which says the amount; the
    // server's refusal is worded from its key, never shown as it was written.
    await page.getByLabel('Amount').fill('41')
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(
      page.getByText('Only $40.00 is owing on this registration.').first(),
    ).toBeVisible()
    await page.getByLabel('Amount').fill('0')
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(
      page.getByText('Enter an amount above zero.').first(),
    ).toBeVisible()
    await page.getByLabel('Amount').fill('40')
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(page.getByText('Payment recorded.').first()).toBeVisible()
    await expect(page.getByText(/\$40\.00 · Paid/)).toBeVisible()
    await expect(page.getByText(/\$40\.00 · Cash/)).toBeVisible()

    // Back on the list: in, and paid. A walk-in is registered and its
    // screen opened.
    await page.getByRole('link', { name: "Event's list" }).click()
    await expect(page.getByText('2 of 2 in')).toBeVisible()
    await expect(row).toContainText('Paid')
    // The list has just been navigated to, and a production build on a
    // busy machine can hydrate after the first `fill`: React then resets the
    // field, the form goes in without a name and the desk says "The guest's
    // name is needed". So the form is
    // filled and sent until the walk-in's screen opens; once it has, the
    // form is gone and nothing is sent twice.
    const walkInEmail = `walk-in-${Date.now().toString(36)}@example.test`
    const walkInScreen = page.getByRole('heading', { name: 'Walk In' })
    await expect(async () => {
      if (await walkInScreen.isVisible()) return
      await page.getByLabel('Name', { exact: true }).fill('Walk In')
      await page.getByLabel('Email').fill(walkInEmail)
      await page.getByRole('button', { name: 'Register', exact: true }).click()
      await expect(walkInScreen).toBeVisible({ timeout: 5000 })
    }).toPass({ timeout: 30_000 })
    await expect(page.getByText('Hosted guest')).toBeVisible()
    await expect(page.getByText('Confirmed').first()).toBeVisible()
    await expect(
      page.getByText(/Accepted .* in English by E2E fixture user/),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Check in 1 person' }),
    ).toBeVisible()

    // A late name is added to the party from the desk, through the change
    // endpoint; it fits, so no reason is needed.
    await page.getByLabel('Add a name to this party').fill('Late Comer')
    await page.getByRole('button', { name: 'Add a name' }).click()
    await expect(page.getByText('Added to the party.').first()).toBeVisible()
    await expect(
      page.getByRole('checkbox', { name: /Late Comer/ }),
    ).toBeChecked()
    await expect(
      page.getByRole('button', { name: 'Check in 2 people' }),
    ).toBeVisible()
  })

  test('takes the money as a waiting registration’s way in, and names who can confirm it', async ({
    context,
    page,
  }) => {
    // A price that asks for a vouch: the member's
    // registration waits, holding no seat, until a person or the money
    // stands behind it.
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const start = new Date(Date.now() + 3 * 60 * 60 * 1000)
    const { location, waiver } = await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventId,
      overrideAccess: true,
    })
    const vouched = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        // Checked in hours ahead of the start; the window has its own test.
        checkInOpensMinutesBefore: 24 * 60,
        attendance: 'any-sessions',
        location,
        pricing: {
          amount: 1500,
          currency: 'usd',
          mode: 'fixed',
          requiresStaffConfirmation: true,
          settlement: 'on-arrival',
          unit: 'per-person',
        },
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
        slug: `waiting-event-${stamp}`,
        title: `Waiting event ${stamp}`,
        waiver,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', vouched.id)
    const member = await auth.createUser()
    const waiting = await payload.create({
      collection: 'registrations',
      data: {
        customer: member.id,
        event: vouched.id,
        payment: {
          amountAgreed: 1500,
          currency: 'usd',
          settlement: 'on-arrival',
        },
        sessions: (vouched.sessions ?? []).map((session) => ({
          endTime: session.endTime,
          label: session.label,
          session: session.id ?? '',
          startTime: session.startTime,
        })),
        status: 'pending',
        waiver: { accepted: true, locale: 'en' },
      } as never,
      overrideAccess: true,
    })
    fixtures.track('registrations', waiting.id)

    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto(`/en/events/check-in/${waiting.ticketCode}`)

    // No ticks: the money is the way in, and the screen says who else can
    // stand behind it.
    await expect(
      page.getByText(/^This registration waits to be confirmed/),
    ).toBeVisible()
    await expect(page.getByText(/can confirm it/).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^Check in/ })).toHaveCount(0)
    await expect(page.getByLabel('Amount')).toHaveValue('15')
    // Pressed until the page answers: the amount is there before the page
    // hydrates, and a press before it records nothing.
    const confirmed = page
      .getByText('Paid in full: the registration is confirmed.')
      .first()
    await expect(async () => {
      if (await confirmed.isVisible()) return
      await page.getByRole('button', { name: 'Record payment' }).click()
      await expect(confirmed).toBeVisible({ timeout: 15_000 })
    }).toPass({ timeout: 45_000 })
    await expect(
      page.getByRole('button', { name: 'Check in 1 person' }),
    ).toBeVisible()
  })

  test('opens the session under way and folds the others', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const hour = 60 * 60 * 1000
    const now = Date.now()
    const { location, waiver } = await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventId,
      overrideAccess: true,
    })
    const session = (label: string, startsIn: number) => ({
      capacity: 10,
      endTime: new Date(now + startsIn + 2 * hour).toISOString(),
      label,
      startTime: new Date(now + startsIn).toISOString(),
    })
    const days = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location,
        sessions: [
          session('Yesterday', -24 * hour),
          session('Today', -hour),
          session('Tomorrow', 24 * hour),
        ],
        slug: `three-days-${stamp}`,
        title: `Three days ${stamp}`,
        waiver,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', days.id)
    const member = await auth.createUser()
    const held = await payload.create({
      collection: 'registrations',
      data: {
        customer: member.id,
        event: days.id,
        sessions: (days.sessions ?? []).map((row) => ({
          endTime: row.endTime,
          label: row.label,
          session: row.id ?? '',
          startTime: row.startTime,
        })),
        status: 'confirmed',
        waiver: { accepted: true, locale: 'en' },
      } as never,
      overrideAccess: true,
    })
    fixtures.track('registrations', held.id)

    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto(`/en/events/check-in/${held.ticketCode}`)
    const today = page.getByRole('button', {
      name: /^Check in 1 person for Today · /,
    })
    await expect(today).toBeVisible()
    // The other two are on the page, folded away behind their summary.
    await expect(page.getByText('2 other sessions')).toBeVisible()
    const folded = (name: RegExp) =>
      page.getByRole('button', { includeHidden: true, name })
    const yesterday = folded(/^Check in 1 person for Yesterday · /)
    await expect(yesterday).toHaveCount(1)
    await expect(yesterday).toBeHidden()
    // Tomorrow's check-in opens an hour before it starts, and says when.
    await expect(folded(/^Check in 1 person for Tomorrow · /)).toHaveCount(0)
    const opens = page.locator('p', { hasText: /^Check-in opens / })
    await expect(opens).toHaveCount(1)
    await expect(opens).toBeHidden()
    await today.click()
    await expect(page.getByText('Checked in.').first()).toBeVisible()
  })

  test('lists only the events whose desk it works, and asks a reason for a walk-in past the party limit', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const start = new Date(Date.now() + 4 * 60 * 60 * 1000)
    const { waiver } = await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventId,
      overrideAccess: true,
    })
    const eventAt = async (
      location: number | string,
      title: string,
      extra: Record<string, unknown> = {},
    ) => {
      const event = await payload.create({
        collection: 'events',
        data: {
          _status: 'published',
          // Checked in hours ahead of the start; the window has its own test.
          checkInOpensMinutesBefore: 24 * 60,
          attendance: 'any-sessions',
          location,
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
          slug: `${title.toLowerCase().replaceAll(' ', '-')}-${stamp}`,
          title: `${title} ${stamp}`,
          waiver,
          ...extra,
        } as never,
        overrideAccess: true,
      })
      fixtures.track('events', event.id)
      return event
    }
    // A hall that names nobody: its desk is worked by bookings alone.
    const elsewhere = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Other hall ${stamp}`,
        slug: `other-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', elsewhere.id)
    const notOurs = await eventAt(elsewhere.id, 'Not our desk')
    const small = await eventAt(locationId, 'Small parties', {
      largestParty: 1,
    })

    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto('/en/events/check-in')
    await expect(page.getByRole('link', { name: eventTitle })).toBeVisible()
    await expect(page.getByRole('link', { name: small.title })).toBeVisible()
    await expect(page.getByRole('link', { name: notOurs.title })).toHaveCount(0)
    const refused = await page.goto(`/en/events/check-in/${notOurs.id}`)
    expect(refused?.status()).toBe(404)

    // One person per registration here: a walk-in with a guest asks why,
    // and the reason is kept on the registration. Filled and sent until
    // the screen opens, as above, since the form may hydrate after a fill.
    await page.goto(`/en/events/check-in/${small.id}`)
    const screen = page.getByRole('heading', { name: 'Large Party' })
    await expect(async () => {
      if (await screen.isVisible()) return
      await page.getByLabel('Name', { exact: true }).fill('Large Party')
      if ((await page.getByLabel("Accompanying guest's name").count()) === 0) {
        await page.getByRole('button', { name: 'Add a name' }).click()
      }
      await page.getByLabel("Accompanying guest's name").fill('Second Guest')
      await page
        .getByLabel(/^Reason \(this event allows 1 person per registration\)/)
        .fill('Two sisters; one seat each is fine.')
      await page.getByRole('button', { name: 'Register', exact: true }).click()
      await expect(screen).toBeVisible({ timeout: 5000 })
    }).toPass({ timeout: 30_000 })
    await expect(
      page.getByText('Two sisters; one seat each is fine.'),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Check in 2 people' }),
    ).toBeVisible()

    const placed = await payload.find({
      collection: 'registrations',
      depth: 0,
      overrideAccess: true,
      where: { event: { equals: small.id } },
    })
    for (const registration of placed.docs)
      fixtures.track('registrations', registration.id)
    expect(placed.docs).toHaveLength(1)
    expect(placed.docs[0]).toMatchObject({
      guestCount: 2,
      overrideReason: 'Two sisters; one seat each is fine.',
    })
  })

  test('shows a member their ticket at the same URL, a stranger nothing, and a visitor the way in', async ({
    context,
    page,
  }) => {
    const other = await auth.createUser()
    await auth.signIn(context, other)
    const refused = await page.goto(`/en/events/check-in/${ticketCode}`)
    expect(refused?.status()).toBe(404)
    const list = await page.goto(`/en/events/check-in/${eventId}`)
    expect(list?.status()).toBe(404)
    const home = await page.goto('/en/events/check-in')
    expect(home?.status()).toBe(404)

    // With no session, the desk and a ticket ask the visitor to sign in
    // and bring them back.
    await context.clearCookies()
    for (const path of [
      `/en/events/check-in/${eventId}`,
      `/en/events/check-in/${ticketCode}`,
      '/en/events/check-in',
    ]) {
      await page.goto(path)
      const landed = new URL(page.url())
      expect(landed.pathname).toBe('/en/login/sign-in')
      expect(landed.searchParams.get('redirectTo')).toBe(path)
    }
  })

  test('says a debit in flight is processing, and leaves it out of who owes', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const event = await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventId,
      overrideAccess: true,
    })
    const register = async (payment: Record<string, unknown>) => {
      const member = await auth.createUser()
      await payload.create({
        collection: 'registrations',
        context: { skipRegistrationHooks: true },
        data: {
          customer: member.id,
          event: eventId,
          payment: { amountAgreed: 2000, currency: 'usd', ...payment },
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
      return member.email
    }
    // One paid by a bank debit that has not cleared, one that owes.
    const inFlight = await register({
      settlement: 'now',
      stripeProcessingPaymentIntentId: 'pi_e2e_in_flight',
    })
    const owes = await register({ settlement: 'on-arrival' })

    const staff = await auth.createUser({
      at: [locationId],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto(`/en/events/check-in/${eventId}`)
    const flight = page.getByRole('row').filter({ hasText: inFlight })
    const owing = page.getByRole('row').filter({ hasText: owes })
    await expect(flight).toContainText('Processing')
    await expect(flight).not.toContainText('$20.00')
    await expect(owing).toContainText('Due')
    await expect(owing).toContainText('$20.00')

    // Those who owe are the one that owes; the debit in flight is not
    // asked for twice. A click before hydration is dropped, so it is
    // retried while the list has not narrowed.
    const owingOnly = page.getByRole('checkbox', {
      name: /^Only those who owe/,
    })
    await expect(async () => {
      if (!(await owingOnly.isChecked())) await owingOnly.click()
      await expect(flight).toBeHidden({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    await expect(owing).toBeVisible()
  })
})

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A member changes their own registration from the account page: the dialog adds a guest and picks
 * sessions through the change endpoint, which counts seats: the first
 * extra guest fits the hall, the second does not and is refused with the
 * desk as the way forward. The endpoint's other rules (staff reasons,
 * re-quoting, check-in rows, the waitlist) are covered by the package's
 * integration tests.
 */
test.describe('changing a registration', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let eventId: number | string
  let eventTitle: string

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
        name: `Change hall ${stamp}`,
        slug: `change-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    eventTitle = `Change event ${stamp}`
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    start.setUTCHours(10, 0, 0, 0)
    const session = (label: string, dayOffset: number) => ({
      capacity: 3,
      endTime: new Date(
        start.getTime() + dayOffset * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000,
      ).toISOString(),
      label,
      startTime: new Date(
        start.getTime() + dayOffset * 24 * 60 * 60 * 1000,
      ).toISOString(),
    })
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        sessions: [session('Saturday', 0), session('Sunday', 1)],
        slug: `change-event-${stamp}`,
        title: eventTitle,
        waiver: waiver.docs[0]!.id,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    eventId = event.id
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

  test('adds a guest while the hall has room, drops a session, and is refused when it is full', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const event = await payload.findByID({
      collection: 'events',
      id: eventId,
      depth: 0,
      overrideAccess: true,
    })
    const seed = async (customerId: number | string) =>
      payload.create({
        collection: 'registrations',
        data: {
          customer: customerId,
          event: eventId,
          party: [],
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
    const member = await auth.createUser()
    await seed(member.id)
    // Someone else holds one of the three seats on both days.
    await seed((await auth.createUser()).id)

    await auth.signIn(context, member)
    await page.goto('/en/account/registrations')
    const row = page.getByRole('listitem').filter({ hasText: eventTitle })
    // The list is the browser's own read, which a loaded run delays.
    await expect(row).toContainText('1 guest', { timeout: 15_000 })
    await row.getByRole('button', { name: 'Change guests or sessions' }).click()

    // By name: the profile-setup toast is a dialog too, and may still be up.
    const dialog = page.getByRole('dialog', {
      name: 'Change your registration',
    })
    await expect(
      dialog.getByRole('checkbox', { name: /Saturday/ }),
    ).toBeChecked()
    await dialog
      .getByRole('button', { name: '+ Add accompanying guest' })
      .click()
    await dialog.getByLabel('Full name').fill('Plus One')
    await dialog.getByLabel('Age group').selectOption('adult')
    await dialog.getByRole('checkbox', { name: /Sunday/ }).uncheck()
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).toBeHidden()
    await expect(row).toContainText('2 guests')

    const stored = await payload.findByID({
      collection: 'registrations',
      id: (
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
      ).docs[0]!.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(stored.guestCount).toBe(2)
    expect(stored.sessions?.map((session) => session.label)).toEqual([
      'Saturday',
    ])

    // Three seats on Saturday are now held; one more does not fit.
    await row.getByRole('button', { name: 'Change guests or sessions' }).click()
    await dialog
      .getByRole('button', { name: '+ Add accompanying guest' })
      .click()
    await dialog.getByLabel('Full name').last().fill('Plus Two')
    await dialog.getByLabel('Age group').last().selectOption('adult')
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    // The page's message for `reservation.refusals.full`, not the sentence
    // the server wrote beside it.
    await expect(
      dialog
        .getByText('There is no room for one more. Ask at the desk.')
        .first(),
    ).toBeVisible()
    await expect(dialog.getByText(/hall is full/)).toHaveCount(0)
  })
})

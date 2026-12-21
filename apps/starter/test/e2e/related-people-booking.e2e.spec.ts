import { AuthFixtures, mailSink } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

const SUGGESTED = 'Add a person you booked with before, or a related person:'
const LINKED = 'Linked to their account: they get an email that you added them.'

/**
 * A member registers a related person by picking them from the names the
 * form offers; that person is emailed, sees the registration under their
 * own registrations, marked with who made it, and reports that it is not
 * right, which changes nothing. The rules behind it (the save-time check,
 * the refusals, export, erasure and merge) are covered by the package's
 * integration tests.
 */
test.describe('related people on a booking', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let eventId: number | string
  let eventTitle: string

  test.beforeAll(async () => {
    test.skip(
      !mailSink.dir(),
      'EMAIL_SINK_DIR is unset: set it and restart the dev server. A skip is not a pass.',
    )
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
        name: `Related hall ${stamp}`,
        slug: `related-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    eventTitle = `Related event ${stamp}`
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    start.setUTCHours(10, 0, 0, 0)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        location: location.id,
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
        slug: `related-event-${stamp}`,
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

  test('a member registers a related person, who is told, sees it, and reports it is not right', async ({
    browser,
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const ana = await auth.createUser({ named: true })
    const ravi = await auth.createUser({ named: true })
    for (const [account, givenName] of [
      [ana, 'Ana'],
      [ravi, 'Ravi'],
    ] as const) {
      await payload.update({
        collection: 'users',
        data: { familyName: 'Rivera', givenName } as never,
        id: account.id,
        overrideAccess: true,
      })
    }
    // Staff record the relationship; the profile writes Ravi's side.
    await payload.update({
      collection: 'users',
      data: {
        relationships: [{ relatedUser: ravi.id, type: 'spouse' }],
      } as never,
      id: ana.id,
      overrideAccess: true,
    })
    const before = mailSink.latestFor(ravi.email)?.file

    await auth.signIn(context, ana)
    await page.goto(`/en/account/registrations?event=${eventId}`)
    await expect(page.locator('#registration-event')).toHaveValue(
      String(eventId),
    )
    await expect(page.getByText(SUGGESTED)).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Ravi Rivera', exact: true }).click()
    await expect(page.getByLabel('Full name')).toHaveValue('Ravi Rivera')
    await expect(page.getByText(LINKED)).toBeVisible()
    await page.getByLabel('Age group').selectOption('adult')
    await page.getByRole('checkbox', { name: /I accept/ }).check()
    await page.getByRole('button', { name: 'Register', exact: true }).click()
    await expect(page.getByText('Registration confirmed.').first()).toBeVisible(
      { timeout: 15_000 },
    )

    // Ravi also gets the mail about the relationship itself: find this one by
    // its subject.
    const subject = `Ana Rivera registered you for ${eventTitle}`
    const told = () =>
      mailSink
        .all(ravi.email, before)
        .filter((mail) => mail.subject === subject)
    await expect.poll(() => told().length, { timeout: 15_000 }).toBe(1)
    expect(told()[0]!.text).toContain(
      'People related to you can register you for events.',
    )

    // Ravi sees it under his own registrations, and cannot change it.
    const raviContext = await browser.newContext()
    const raviPage = await raviContext.newPage()
    await auth.signIn(raviContext, ravi)
    await raviPage.goto('/en/account/registrations')
    const made = raviPage.getByRole('listitem').filter({ hasText: eventTitle })
    await expect(made).toContainText('Registered by Ana Rivera', {
      timeout: 15_000,
    })
    await expect(made.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
    await made.getByRole('button', { name: 'This is not right' }).click()
    await expect(
      made.getByText(
        'We told our staff. Nothing changes until they look at it.',
      ),
    ).toBeVisible()
    await raviContext.close()

    const stored = await payload.find({
      collection: 'registrations',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: {
        and: [{ event: { equals: eventId } }, { customer: { equals: ana.id } }],
      },
    })
    expect(stored.docs[0]!.status).toBe('confirmed')
    expect(
      stored.docs[0]!.party?.map(
        (row) => (row as { account?: unknown }).account,
      ),
    ).toEqual([ravi.id])
  })
})

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * The panels modules add to a document's edit view, drawn with Payload's
 * controls and reached as staff reach them: each act goes through its
 * endpoint and lands on the record. A click or a keystroke before the
 * panel hydrates is lost, so the first of each is retried until it takes.
 */
test.describe('the staff panels', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('resends a verification email to an account that has not verified', async ({
    context,
    page,
  }) => {
    const someone = await auth.createUnverifiedUser()
    await auth.signIn(context, await auth.createAdmin())

    await page.goto(panel(`/collections/users/${someone.id}`))
    const resend = page.getByRole('button', {
      name: 'Resend verification email',
    })
    const sent = page.getByText('Sent. It can take a few minutes to arrive.')
    await expect(async () => {
      // A press that takes renames the button for good, and asking whether
      // a button that is gone is enabled waits without end. `isVisible`
      // answers at once.
      if (await resend.isVisible()) await resend.click({ timeout: 2000 })
      await expect(sent).toBeVisible({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
  })

  test('starts a merge into an account, and cancels it on its request', async ({
    context,
    page,
  }) => {
    const survivor = await auth.createUser()
    const loser = await auth.createUser()
    await auth.signIn(context, await auth.createAdmin())

    await page.goto(panel(`/collections/users/${survivor.id}`))
    const duplicate = page.getByLabel('The duplicate account’s email')
    const start = page.getByRole('button', { name: 'Start merge' })
    await expect(async () => {
      await duplicate.fill('')
      await duplicate.fill(loser.email)
      await expect(start).toBeEnabled({ timeout: 1000 })
    }).toPass({ timeout: 20_000 })
    await start.click()
    await expect(
      page.getByText(/^Confirmation emails sent to both addresses/),
    ).toBeVisible()

    const payload = await getPayloadClient()
    const request = (
      await payload.find({
        collection: 'user-merge-requests',
        depth: 0,
        overrideAccess: true,
        where: { survivor: { equals: survivor.id } },
      })
    ).docs[0]!
    fixtures.track('user-merge-requests', request.id)

    await page.goto(panel(`/collections/user-merge-requests/${request.id}`))
    const cancel = page.getByRole('button', { name: 'Cancel this request' })
    const cancelled = page.getByText(/^Canceled\. Reload this page/)
    await expect(async () => {
      if (await cancel.isEnabled()) await cancel.click({ timeout: 2000 })
      await expect(cancelled).toBeVisible({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    expect(
      (
        await payload.findByID({
          collection: 'user-merge-requests',
          depth: 0,
          id: request.id,
          overrideAccess: true,
        })
      ).status,
    ).toBe('cancelled')
  })

  test("changes a registration's party through its panel", async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = uniqueSlug('panel')
    const location = await payload.create({
      collection: 'locations',
      data: { active: true, name: `Panel hall ${stamp}`, slug: stamp } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    const start = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        // Names are asked, so a guest with no name is refused.
        party: { askNames: true },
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
        slug: `event-${stamp}`,
        title: `Panel event ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    const member = await auth.createUser()
    const registration = await payload.create({
      collection: 'registrations',
      data: {
        customer: member.id,
        event: event.id,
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
    fixtures.track('registrations', registration.id)
    await auth.signIn(context, await auth.createAdmin())

    await page.goto(panel(`/collections/registrations/${registration.id}`))
    const add = page.getByRole('button', { name: 'Add a guest' })
    const name = page.getByLabel('Full name', { exact: true })
    await expect(async () => {
      if ((await name.count()) === 0) await add.click({ timeout: 2000 })
      await expect(name).toHaveCount(1, { timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    // A guest with no name is refused, and the panel shows the refusal.
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(
      page.getByText('Every accompanying guest needs a name and an age group.'),
    ).toBeVisible()
    await name.fill('Plus One')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(
      page.getByText(/^Saved\. The registration is now/),
    ).toBeVisible()

    const stored = await payload.findByID({
      collection: 'registrations',
      depth: 0,
      id: registration.id,
      overrideAccess: true,
    })
    expect(stored.party?.map((row) => row.name)).toEqual(['Plus One'])
  })

  test('swaps the session of a one-session event with a reason typed, and gives several only when asked', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = uniqueSlug('several')
    const location = await payload.create({
      collection: 'locations',
      data: { active: true, name: `Hall ${stamp}`, slug: stamp } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    const session = (label: string, days: number) => {
      const start = Date.now() + days * 24 * 60 * 60 * 1000
      return {
        capacity: 10,
        endTime: new Date(start + 2 * 60 * 60 * 1000).toISOString(),
        label,
        startTime: new Date(start).toISOString(),
      }
    }
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'one-session',
        location: location.id,
        sessions: [session('First', 10), session('Second', 11)],
        slug: `event-${stamp}`,
        title: `Several event ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    const [first] = event.sessions ?? []
    const member = await auth.createUser()
    const registration = await payload.create({
      collection: 'registrations',
      data: {
        customer: member.id,
        event: event.id,
        party: [],
        sessions: [
          {
            endTime: first!.endTime,
            label: first!.label,
            session: first!.id ?? '',
            startTime: first!.startTime,
          },
        ],
        status: 'confirmed',
        waiver: { accepted: true, locale: 'en' },
      } as never,
      overrideAccess: true,
    })
    fixtures.track('registrations', registration.id)
    const getSessions = async () =>
      (
        await payload.findByID({
          collection: 'registrations',
          depth: 0,
          id: registration.id,
          overrideAccess: true,
        })
      ).sessions?.map(({ label }) => label)
    await auth.signIn(context, await auth.createAdmin())

    await page.goto(panel(`/collections/registrations/${registration.id}`))
    const one = page.getByRole('checkbox', { name: /^First:/ })
    const two = page.getByRole('checkbox', { name: /^Second:/ })
    const several = page.getByRole('checkbox', {
      name: 'Give more than one session',
    })
    const reason = page.locator('#field-changeReason')
    const save = page.getByRole('button', { name: 'Save changes' })
    await expect(one).toBeChecked()
    await expect(several).not.toBeChecked()

    // A reason typed for something else: the session ticked still replaces.
    await expect(async () => {
      await reason.fill('Room for a larger party')
      await two.check({ timeout: 2000 })
      await expect(one).not.toBeChecked({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    await save.click()
    await expect(
      page.getByText(/^Saved\. The registration is now/),
    ).toBeVisible()
    expect(await getSessions()).toEqual(['Second'])

    // Several are given when asked for, and only with a reason.
    await several.check()
    await one.check()
    await expect(two).toBeChecked()
    await reason.fill('')
    await save.click()
    await expect(
      page.getByText(/^This is more sessions than the event allows\./),
    ).toBeVisible()
    expect(await getSessions()).toEqual(['Second'])
    await reason.fill('Helps at both')
    await save.click()
    await expect.poll(getSessions).toHaveLength(2)

    // Holding two, the registration opens with the box ticked.
    await page.reload()
    await expect(several).toBeChecked()
  })
})

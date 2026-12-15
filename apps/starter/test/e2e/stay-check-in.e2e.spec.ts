import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A house's desk as its coordinator works it on
 * the site: the account menu opens it, a coordinator of one house lands on
 * that house's day, the guest due today is among the arrivals, and the
 * stay's sheet checks them in, takes the stay's price with a donation
 * beyond it, and checks them out. The rules (who may, the refusals, the
 * transaction) are covered by the package's integration tests.
 */
test.describe('the house desk', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let houseId: number | string
  let houseName: string
  let memberId: number | string
  let stayId: number | string
  let coordinatorUser: Awaited<ReturnType<typeof auth.createUser>>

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
    houseName = `Desk house ${stamp}`
    const house = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: houseName,
        slug: `desk-house-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    coordinatorUser = await auth.createUser({
      at: [house.id],
      roles: ['reservation:stay-coordinator'],
    })
    fixtures.track('locations', house.id)
    houseId = house.id
    const stayType = await payload.create({
      collection: 'stay-types',
      data: {
        active: true,
        duration: 60,
        name: `Desk night ${stamp}`,
        pricing: {
          amount: 5000,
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
    const room = await payload.create({
      collection: 'stay-rooms',
      data: {
        active: true,
        location: house.id,
        name: `Desk room ${stamp}`,
        services: [stayType.id],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('stay-rooms', room.id)

    const member = await auth.createUser()
    memberId = member.id
    // Due an hour ago and staying the night: today's arrival, whatever
    // the hour. Placed as staff would leave it: requested, then confirmed
    // with its room by the house's coordinator.
    const requested = await payload.create({
      collection: 'reservations',
      context: { skipReservationHooks: true },
      data: {
        customer: member.id,
        endTime: new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString(),
        location: house.id,
        party: [],
        payment: {
          amountAgreed: 5000,
          currency: 'usd',
          settlement: 'on-arrival',
        },
        purpose: 'family-visit',
        resource: room.id,
        service: stayType.id,
        startTime: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        status: 'pending',
        waiverAccepted: true,
      } as never,
      overrideAccess: true,
    })
    const stay = await payload.update({
      collection: 'reservations',
      context: { skipReservationHooks: true },
      data: { status: 'confirmed' } as never,
      id: requested.id,
      overrideAccess: true,
      user: (await payload.findByID({
        collection: 'users',
        id: coordinatorUser.id,
        overrideAccess: true,
      })) as never,
    })
    fixtures.track('reservations', stay.id)
    stayId = stay.id
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    const donations = await payload.find({
      collection: 'donations',
      depth: 0,
      overrideAccess: true,
      where: { donor: { equals: memberId } },
    })
    for (const donation of donations.docs)
      fixtures.track('donations', donation.id)
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('checks a guest in, takes the stay’s price and a donation, and checks them out', async ({
    context,
    page,
  }) => {
    await auth.signIn(context, coordinatorUser)

    // Its way in is the account menu; one house opens straight onto its day.
    await page.goto('/en')
    await page.getByRole('button', { name: /^Your account/ }).click()
    await page.getByRole('menuitem', { name: 'House desk' }).click()
    // The redirect to the one house follows the page's streamed shell, on a
    // loaded gate later than the default five seconds.
    await expect(page).toHaveURL(
      new RegExp(`/en/stays/check-in/${String(houseId)}$`),
      { timeout: 15_000 },
    )
    await expect(page.getByRole('heading', { name: houseName })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Arriving (1)' }),
    ).toBeVisible()
    const arrival = page.getByRole('link', { name: /E2E fixture user/ })
    await expect(arrival).toContainText('$50.00 owing')
    await arrival.click()

    // The sheet: the guest, the purpose, the money owing.
    await expect(page).toHaveURL(new RegExp(`/${String(stayId)}$`))
    await expect(
      page.getByRole('heading', { name: 'E2E fixture user' }),
    ).toBeVisible()
    await expect(page.getByText('Family visit')).toBeVisible()
    await page.getByRole('button', { name: 'Check in' }).click()
    // A notice is said twice, to the eye and to a screen reader.
    await expect(page.getByText('Checked in.').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Check out' })).toBeVisible()

    // The price is prefilled; what is handed over beyond it is
    // recorded as a donation in the same request.
    await expect(page.getByLabel('Amount')).toHaveValue('50')
    await page.getByLabel('Amount').fill('70')
    await page.getByRole('button', { name: 'Record payment' }).click()
    await expect(
      page
        .getByText('Recorded $50.00 toward the stay and a donation of $20.00.')
        .first(),
    ).toBeVisible()
    const payload = await getPayloadClient()
    const donations = await payload.find({
      collection: 'donations',
      depth: 0,
      overrideAccess: true,
      where: { donor: { equals: memberId } },
    })
    expect(donations.docs).toHaveLength(1)
    expect(donations.docs[0]).toMatchObject({
      amount: 2000,
      givenWith: `A stay at ${houseName}`,
    })

    await page.getByRole('button', { name: 'Check out' }).click()
    await expect(
      page.getByText('Checked out. The stay is closed.').first(),
    ).toBeVisible()
    await expect(page.getByText('Checked out', { exact: true })).toBeVisible()
  })
})

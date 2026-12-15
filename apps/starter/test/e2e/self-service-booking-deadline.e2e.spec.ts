import { randomUUID } from 'node:crypto'

import type { Payload } from 'payload'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The self-service edit and cancel deadline: `@pravahaone/payload-reservation`'s
 * `assertWithinSelfServiceWindow` (a cancel or a change of schedule, on both
 * `reservations` and `registrations`) and `assertWithinEditWindow` (the detail fields
 * `purpose`, `reference` and `travelNotes`, on `reservations` only).
 *
 * The site default comes from the environment, which this suite does
 * not set, so each test makes its own location with a known
 * `selfServiceDeadlineHours` and books there: a location's override outranks
 * the default, and an event's outranks its location's. A booking outside the
 * window starts beyond the override but inside the 48-hour default, so an
 * ignored override shows as a refusal; a start clear of both would not.
 *
 * Not covered: the edit dialogs themselves (these specs patch the
 * collections directly), an event's override beating its location's, and
 * `assertCanConfirmStay`'s confirm-time gate, which a pending reservation never
 * reaches.
 */

const uniqueName = (prefix: string) =>
  `E2E ${prefix} ${randomUUID().slice(0, 8)}`

const LOCATION_DEADLINE_HOURS = 6
const INSIDE_WINDOW_HOURS = 3 // Inside both the override and the default.
const OUTSIDE_WINDOW_HOURS = 20 // Outside the override, inside the default.

const hoursFromNow = (hours: number): string =>
  new Date(Date.now() + hours * 60 * 60 * 1000).toISOString()

const seedLocation = async (payload: Payload) =>
  payload.create({
    collection: 'locations',
    data: {
      name: uniqueName('Location'),
      active: true,
      selfServiceDeadlineHours: LOCATION_DEADLINE_HOURS,
    } as never,
    overrideAccess: true,
  })

const seedStayRoom = async (payload: Payload, locationId: number | string) =>
  payload.create({
    collection: 'stay-rooms',
    data: {
      name: uniqueName('Room'),
      active: true,
      location: locationId,
      quantity: 1,
    } as never,
    overrideAccess: true,
  })

/** The seeded liability waiver: every event and stay type names one. */
const seededWaiverId = async (payload: Payload) => {
  const found = await payload.find({
    collection: 'legal-documents',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: 'liability-waiver' } },
  })
  const waiver = found.docs[0]
  if (!waiver)
    throw new Error('The seed has no liability-waiver legal document')
  return waiver.id
}

const seedStayType = async (payload: Payload) =>
  payload.create({
    collection: 'stay-types',
    data: {
      name: uniqueName('Stay type'),
      active: true,
      duration: 1_440,
      durationType: 'flexible',
      waiver: await seededWaiverId(payload),
    } as never,
    overrideAccess: true,
  })

/**
 * Pending, not confirmed: `assertCanConfirmStay`'s gate fires only on
 * confirmation and the deadline hooks do not read `status`, so a pending
 * reservation takes the same path without the gate's coordinator setup.
 */
const seedReservation = async (
  payload: Payload,
  args: {
    customerId: number | string
    resourceId: number | string
    serviceId: number | string
    startTime: string
  },
) =>
  payload.create({
    collection: 'reservations',
    data: {
      customer: args.customerId,
      // Derived from `startTime`, not a second clock read, so it is never a
      // millisecond short of the service's 1,440-minute minimum.
      endTime: new Date(
        new Date(args.startTime).getTime() + 24 * 60 * 60 * 1000,
      ).toISOString(),
      party: [],
      purpose: 'family-visit',
      resource: args.resourceId,
      service: args.serviceId,
      startTime: args.startTime,
      status: 'pending',
      waiverAccepted: true,
    } as never,
    overrideAccess: true,
  })

/**
 * A published event with one two-hour session at `startTime`, at the
 * location whose deadline override governs. One event per registration
 * below: a member holds at most one registration per event.
 */
const seedEvent = async (
  payload: Payload,
  args: { locationId: number | string; startTime: string },
) => {
  const title = uniqueName('Event')
  return payload.create({
    collection: 'events',
    data: {
      _status: 'published',
      attendance: 'any-sessions',
      location: args.locationId,
      sessions: [
        {
          capacity: 10,
          // Same float-safe shape as `seedReservation` above.
          endTime: new Date(
            new Date(args.startTime).getTime() + 2 * 60 * 60 * 1000,
          ).toISOString(),
          startTime: args.startTime,
        },
      ],
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title,
      waiver: await seededWaiverId(payload),
    } as never,
    overrideAccess: true,
  })
}

/**
 * A member's registration for every session of the event, seeded through
 * the local API rather than the request endpoint: the deadline hook under
 * test measures from the derived `startTime`, which `setRegistrationSpan` sets
 * from the sessions copied here.
 */
const seedRegistration = async (
  payload: Payload,
  args: {
    customerId: number | string
    event: {
      id: number | string
      sessions?:
        | { endTime: string; id?: string | null; startTime: string }[]
        | null
    }
  },
) =>
  payload.create({
    collection: 'registrations',
    data: {
      customer: args.customerId,
      event: args.event.id,
      party: [],
      sessions: (args.event.sessions ?? []).map((session) => ({
        endTime: session.endTime,
        session: session.id ?? '',
        startTime: session.startTime,
      })),
      status: 'confirmed',
      waiver: { accepted: true },
    } as never,
    overrideAccess: true,
  })

const expectOk = async (
  response: { status: () => number; text: () => Promise<string> },
  label: string,
) => {
  if (response.status() < 200 || response.status() >= 300) {
    const body = await response.text()
    throw new Error(
      `${label}: expected 2xx, got ${response.status()}.\nServer said: ${body.slice(0, 800)}`,
    )
  }
}

test.describe('self-service booking edit/cancel deadline', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  // One member and one sign-in for both cases, as in the tests below: every
  // sign-in spends the suite's shared rate-limit budget.
  test('self-service cancel is refused inside the deadline and allowed outside it', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const location = await seedLocation(payload)
    const [roomA, roomB, stayType, member] = await Promise.all([
      seedStayRoom(payload, location.id),
      seedStayRoom(payload, location.id),
      seedStayType(payload),
      auth.createUser(),
    ])
    await auth.signIn(context, member)

    // Two rooms: a stay runs 24 hours, so `soon` and `later` overlap, and in
    // one room payload-reserve's `validateConflicts` would refuse `later` as
    // a double booking.
    const soon = await seedReservation(payload, {
      customerId: member.id,
      resourceId: roomA.id,
      serviceId: stayType.id,
      startTime: hoursFromNow(INSIDE_WINDOW_HOURS),
    })
    const later = await seedReservation(payload, {
      customerId: member.id,
      resourceId: roomB.id,
      serviceId: stayType.id,
      startTime: hoursFromNow(OUTSIDE_WINDOW_HOURS),
    })

    const blocked = await context.request.patch(
      `/api/reservations/${soon.id}`,
      { data: { status: 'cancelled' }, failOnStatusCode: false },
    )
    expect(
      blocked.status(),
      '⚠️ a self-service cancel inside the notice window must be refused',
    ).toBe(400)

    const allowed = await context.request.patch(
      `/api/reservations/${later.id}`,
      { data: { status: 'cancelled' } },
    )
    await expectOk(allowed, 'self-service cancel outside the notice window')

    const stored = await payload.findByID({
      collection: 'reservations',
      id: later.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(stored.status).toBe('cancelled')
  })

  test('editing purpose is refused inside the deadline and allowed outside it', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const location = await seedLocation(payload)
    // Two rooms, for the reason given in the cancel test above.
    const [roomA, roomB, stayType, member] = await Promise.all([
      seedStayRoom(payload, location.id),
      seedStayRoom(payload, location.id),
      seedStayType(payload),
      auth.createUser(),
    ])
    await auth.signIn(context, member)

    const soon = await seedReservation(payload, {
      customerId: member.id,
      resourceId: roomA.id,
      serviceId: stayType.id,
      startTime: hoursFromNow(INSIDE_WINDOW_HOURS),
    })
    const later = await seedReservation(payload, {
      customerId: member.id,
      resourceId: roomB.id,
      serviceId: stayType.id,
      startTime: hoursFromNow(OUTSIDE_WINDOW_HOURS),
    })

    // A value the stay does not hold: writing the one it holds is no edit.
    const blocked = await context.request.patch(
      `/api/reservations/${soon.id}`,
      {
        data: { purpose: 'personal-retreat' },
        failOnStatusCode: false,
      },
    )
    expect(
      blocked.status(),
      '⚠️ editing a detail field inside the notice window must be refused',
    ).toBe(400)
    expect(await blocked.text()).toContain('reservation.refusals.tooLateToEdit')

    const allowed = await context.request.patch(
      `/api/reservations/${later.id}`,
      { data: { purpose: 'personal-retreat' } },
    )
    await expectOk(allowed, 'editing a detail field outside the notice window')

    const stored = await payload.findByID({
      collection: 'reservations',
      id: later.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(stored.purpose).toBe('personal-retreat')
  })

  test('staff are exempt from the deadline that blocks the owning member', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const location = await seedLocation(payload)
    const [room, stayType, member] = await Promise.all([
      seedStayRoom(payload, location.id),
      seedStayType(payload),
      auth.createUser(),
    ])

    const reservation = await seedReservation(payload, {
      customerId: member.id,
      resourceId: room.id,
      serviceId: stayType.id,
      startTime: hoursFromNow(INSIDE_WINDOW_HOURS),
    })

    // The positive control: the owning member is refused, same as the
    // dedicated test above, proving this reservation really is inside the
    // window before showing staff bypass it.
    await auth.signIn(context, member)
    const memberAttempt = await context.request.patch(
      `/api/reservations/${reservation.id}`,
      { data: { status: 'cancelled' }, failOnStatusCode: false },
    )
    expect(
      memberAttempt.status(),
      'setup: the member must be refused, or staff exemption proves nothing',
    ).toBe(400)

    // Whoever looks after bookings, and no wider a role than that.
    await auth.signInAs(context, 'reservation:bookings')
    const staffAttempt = await context.request.patch(
      `/api/reservations/${reservation.id}`,
      { data: { status: 'cancelled' } },
    )
    await expectOk(staffAttempt, 'staff cancelling inside the notice window')

    const stored = await payload.findByID({
      collection: 'reservations',
      id: reservation.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(stored.status).toBe('cancelled')
  })

  test('a registration cannot be self-service cancelled inside the deadline, and can once outside it', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const location = await seedLocation(payload)
    // Two events, not two sessions of one: a member holds one registration
    // per event, so the inside- and outside-window registrations need one each.
    const [soonEvent, laterEvent, member] = await Promise.all([
      seedEvent(payload, {
        locationId: location.id,
        startTime: hoursFromNow(INSIDE_WINDOW_HOURS),
      }),
      seedEvent(payload, {
        locationId: location.id,
        startTime: hoursFromNow(OUTSIDE_WINDOW_HOURS),
      }),
      auth.createUser(),
    ])
    await auth.signIn(context, member)

    const soon = await seedRegistration(payload, {
      customerId: member.id,
      event: soonEvent,
    })
    const later = await seedRegistration(payload, {
      customerId: member.id,
      event: laterEvent,
    })

    const blocked = await context.request.patch(
      `/api/registrations/${soon.id}`,
      {
        data: { status: 'cancelled' },
        failOnStatusCode: false,
      },
    )
    expect(
      blocked.status(),
      '⚠️ the SAME shared hook must gate registrations too, not just reservations',
    ).toBe(400)

    const allowed = await context.request.patch(
      `/api/registrations/${later.id}`,
      {
        data: { status: 'cancelled' },
      },
    )
    await expectOk(
      allowed,
      'self-service registration cancel outside the notice window',
    )

    const stored = await payload.findByID({
      collection: 'registrations',
      id: later.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(stored.status).toBe('cancelled')
  })
})

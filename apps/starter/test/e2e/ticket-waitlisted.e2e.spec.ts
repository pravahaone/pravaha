import { computeTicketLinkKey } from '@pravahaone/payload-reservation/server'

import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A waitlisted guest on a priced event owes nothing until a place is theirs:
 * the ticket shows its status and no price as due, and the desk's list and
 * screen say "Due" of the guest who holds the place alone.
 */
test.describe('a waitlisted guest on a priced event', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
    await fixtures.cleanup()
  })

  test('owes nothing on the ticket or at the desk', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Ticket waitlisted hall ${stamp}`,
        slug: `ticket-waitlisted-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    start.setUTCHours(10, 0, 0, 0)
    const event = (await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'whole-event',
        location: location.id,
        pricing: {
          amount: 5000,
          mode: 'fixed',
          settlement: 'on-arrival',
          unit: 'per-person',
        },
        sessions: [
          {
            capacity: 1,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Morning',
            startTime: start.toISOString(),
          },
        ],
        slug: `ticket-waitlisted-event-${stamp}`,
        title: `Ticket waitlisted event ${stamp}`,
      } as never,
      overrideAccess: true,
    })) as {
      id: number | string
      sessions?: {
        endTime: string
        id?: string
        label?: string
        startTime: string
      }[]
    }
    fixtures.track('events', event.id)
    const sessions = (event.sessions ?? []).map((session) => ({
      endTime: session.endTime,
      label: session.label,
      session: session.id ?? '',
      startTime: session.startTime,
    }))
    const make = async (name: string, status: string) => {
      const made = await payload.create({
        collection: 'registrations',
        data: {
          event: event.id,
          guest: {
            email: `ticket-waitlisted-${name.split(' ')[0]!.toLowerCase()}-${stamp}@example.test`,
            locale: 'en',
            name,
          },
          party: [],
          payment: {
            amountAgreed: 5000,
            settlement: 'on-arrival',
            status: 'due',
          },
          sessions,
          status,
        } as never,
        overrideAccess: true,
      })
      fixtures.track('registrations', made.id)
      return made as {
        id: number | string
        status?: string
        ticketCode?: string
      }
    }
    await make('Holder Guest', 'confirmed')
    const waiting = await make('Waiting Guest', 'waitlisted')
    expect(waiting.status).toBe('waitlisted')
    const code = waiting.ticketCode!
    await page.goto(
      `/en/events/check-in/${code}?k=${computeTicketLinkKey(payload.secret, code)}`,
    )
    // Preconditions: the waitlisted ticket is shown, saying it holds no place.
    await expect(page.getByText('Waiting Guest').first()).toBeVisible()
    await expect(page.getByText(/Waitlisted/).first()).toBeVisible()
    await expect
      .soft(
        page.getByText(/\$50\.00/),
        'the price shown on a waitlisted ticket',
      )
      .toHaveCount(0)
    await expect
      .soft(page.getByText(/\bDue\b/), '"Due" on a waitlisted ticket')
      .toHaveCount(0)

    const staff = await auth.createUser({
      at: [location.id],
      roles: ['reservation:check-in'],
    })
    await auth.signIn(context, staff)
    await page.goto(`/en/events/check-in/${event.id}`)
    const holding = page.getByRole('row').filter({ hasText: 'Holder Guest' })
    const waitingRow = page
      .getByRole('row')
      .filter({ hasText: 'Waiting Guest' })
    // Control: the guest who holds the place owes it.
    await expect(holding).toContainText(/\bDue\b/, { useInnerText: true })
    await expect(holding).toContainText('$50.00')
    await expect(waitingRow).toBeVisible()
    await expect
      .soft(waitingRow, 'the waitlisted desk row')
      .not.toContainText(/\bDue\b|\$50\.00/, { useInnerText: true })

    await page.goto(`/en/events/check-in/${code}`)
    await expect(
      page.getByRole('heading', { name: 'Waiting Guest' }),
    ).toBeVisible()
    await expect
      .soft(page.getByText(/\bDue\b/), '"Due" on the waitlisted desk screen')
      .toHaveCount(0)
  })
})

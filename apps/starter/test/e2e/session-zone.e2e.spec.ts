import type { Payload } from 'payload'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A session's time in the panel is its place's, wherever the staffer is: a browser in London reads a Chicago session at its
 * Chicago hour, and a zone chosen on the saved row to look at the time
 * elsewhere moves nothing when the event is saved.
 */
test.describe('a session in the panel', () => {
  test.use({ timezoneId: 'Europe/London' })
  const auth = new AuthFixtures()
  const made: { collection: 'events' | 'locations'; id: number | string }[] = []
  let payload: Payload

  test.afterAll(async () => {
    for (const { collection, id } of made.reverse()) {
      await payload
        .delete({ collection, id, overrideAccess: true })
        .catch(() => undefined)
    }
    await auth.cleanup()
  })

  test("reads on its place's clock, and a zone chosen to look moves nothing", async ({
    context,
    page,
  }) => {
    payload = await getPayloadClient()
    const stamp = Date.now()
    const location = await payload.create({
      collection: 'locations',
      data: {
        name: `Prairie Hall ${stamp}`,
        slug: `prairie-hall-${stamp}`,
        timezone: 'America/Chicago',
      } as never,
      overrideAccess: true,
    })
    made.push({ collection: 'locations', id: location.id })
    // 19:00 in Chicago.
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        sessions: [
          {
            capacity: 5,
            endTime: '2027-11-02T02:00:00.000Z',
            startTime: '2027-11-02T00:00:00.000Z',
          },
        ],
        slug: `prairie-${stamp}`,
        title: `Prairie ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    made.push({ collection: 'events', id: event.id })

    await auth.signInAsAdmin(context)
    await page.goto(`/admin/collections/events/${event.id}`)
    // The saved tab comes with the page and a click outlasts later form
    // state, but a click before the panel hydrates selects nothing: click
    // until the session's field shows.
    const sessionsTab = page.getByRole('tab', { name: 'Sessions' })
    const start = page.locator('#field-sessions__0__startTime')
    await expect(async () => {
      if ((await sessionsTab.getAttribute('aria-selected')) !== 'true') {
        await sessionsTab.click()
      }
      await expect(start.locator('input').first()).toBeVisible({
        timeout: 2_000,
      })
    }).toPass({ timeout: 30_000 })
    await expect(start.locator('input').first()).toHaveValue(
      'Nov 1, 2027 7:00 PM',
      { timeout: 30_000 },
    )

    // Look at it in Kolkata: the field shows the other clock. The filtered
    // option is taken with the keyboard, since the menu re-renders under a
    // pointer's click.
    const zone = start.locator('.timezone-picker input')
    await zone.fill('Kolkata')
    await expect(page.getByRole('option', { name: /Kolkata/ })).toBeVisible()
    await zone.press('Enter')
    await expect(start.locator('input').first()).toHaveValue(
      'Nov 2, 2027 5:30 AM',
    )
    await page.locator('#action-save').click()
    await expect(page.locator('.payload-toast-container')).toContainText(
      /success/i,
    )

    const saved = (await payload.findByID({
      collection: 'events',
      depth: 0,
      id: event.id,
      overrideAccess: true,
    })) as unknown as {
      sessions: { startTime: string; startTime_tz: string }[]
    }
    expect(saved.sessions[0]!.startTime).toBe('2027-11-02T00:00:00.000Z')
    expect(saved.sessions[0]!.startTime_tz).toBe('America/Chicago')
  })

  test("a session added in the panel keeps the clock time typed, on its place's clock", async ({
    context,
    page,
  }) => {
    payload = await getPayloadClient()
    const stamp = Date.now()
    const location = await payload.create({
      collection: 'locations',
      data: {
        name: `Lake Hall ${stamp}`,
        slug: `lake-hall-${stamp}`,
        timezone: 'America/Chicago',
      } as never,
      overrideAccess: true,
    })
    made.push({ collection: 'locations', id: location.id })
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        sessions: [
          {
            capacity: 5,
            endTime: '2027-12-01T02:00:00.000Z',
            startTime: '2027-12-01T00:00:00.000Z',
          },
        ],
        slug: `lake-${stamp}`,
        title: `Lake ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    made.push({ collection: 'events', id: event.id })

    await auth.signInAsAdmin(context)
    await page.goto(`/admin/collections/events/${event.id}`)
    const sessionsTab = page.getByRole('tab', { name: 'Sessions' })
    const add = page.getByRole('button', { name: 'Add Session' }).first()
    await expect(async () => {
      if ((await sessionsTab.getAttribute('aria-selected')) !== 'true') {
        await sessionsTab.click()
      }
      await expect(add).toBeVisible({ timeout: 2_000 })
    }).toPass({ timeout: 30_000 })
    await add.click()
    for (const [id, typed] of [
      ['date-input-sessions__1__startTime', 'December 2, 2027 10:00 AM'],
      ['date-input-sessions__1__endTime', 'December 2, 2027 11:00 AM'],
    ] as const) {
      const input = page.locator(`#${id}`)
      await input.click()
      await input.fill(typed)
      await page.keyboard.press('Enter')
    }
    await page.locator('#field-sessions__1__capacity').fill('5')
    await page.locator('#action-save').click()
    await expect(page.locator('.payload-toast-container')).toContainText(
      /success/i,
    )

    const saved = (await payload.findByID({
      collection: 'events',
      depth: 0,
      id: event.id,
      overrideAccess: true,
    })) as unknown as {
      sessions: { startTime: string; startTime_tz: string }[]
    }
    // 10:00 in Chicago, not on the London browser's clock.
    expect(saved.sessions[1]!.startTime).toBe('2027-12-02T16:00:00.000Z')
    expect(saved.sessions[1]!.startTime_tz).toBe('America/Chicago')
  })
})

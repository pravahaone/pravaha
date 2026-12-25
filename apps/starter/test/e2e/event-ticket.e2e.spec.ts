import { computeTicketLinkKey } from '@pravahaone/payload-reservation/server'

import { AuthFixtures, mailSink } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile } from './fixtures/turnstile'

/**
 * A registration's ticket as the member sees it:
 * the request from the account page accepts the event's waiver, the
 * list links to the ticket, the ticket shows the QR, the code and the
 * desk code, and the waiver as frozen; the QR endpoint serves a PNG for
 * that code and nothing for a forged one; and the ticket's URL is nothing
 * to a visitor, since it may sit in a camera roll. The message that
 * carries the same ticket is covered by the package's integration tests
 * through the mail sink.
 */
test.describe('an event ticket', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let eventId: number | string
  let eventTitle: string
  let hallName: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const waiver = await payload.find({
      collection: 'legal-documents',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'liability-waiver' } },
    })
    hallName = `Ticket hall ${Date.now().toString(36)}`
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: hallName,
        slug: `ticket-hall-${Date.now().toString(36)}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    eventTitle = `Ticket event ${Date.now().toString(36)}`
    const start = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    start.setUTCHours(10, 0, 0, 0)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'whole-event',
        links: [{ label: 'House rules', url: '/en/legal/terms' }],
        location: location.id,
        sessions: [
          {
            capacity: 20,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Morning',
            startTime: start.toISOString(),
          },
        ],
        slug: eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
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

  test('is reached from the account page after a registration that accepted the waiver', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser({ named: true })
    await auth.signIn(context, user)

    // The event's own page sends a member to the form with the event chosen.
    const eventPage = `/en/events/${eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    await page.goto(eventPage)
    await page.getByRole('link', { name: 'Register', exact: true }).click()
    await expect(page).toHaveURL(
      new RegExp(`/en/account/registrations\\?event=${eventId}$`),
    )
    const form = page.getByRole('button', { name: 'Register', exact: true })
    await expect(form).toBeVisible()
    // The event page's link preselects the event once the list has loaded,
    // and a whole-event registration has every session ticked.
    await expect(page.locator('#registration-event')).toHaveValue(
      String(eventId),
    )
    await expect(page.getByRole('checkbox', { name: /Morning/ })).toBeChecked()

    // Without the waiver the form refuses before asking the server.
    await form.click()
    await expect(
      page.getByText('Please accept the waiver').first(),
    ).toBeVisible()

    await page.getByRole('checkbox', { name: /I accept/ }).check()
    await form.click()
    // The registration writes its rows and queues its mail before it answers.
    await expect(page.getByText('Registration confirmed.').first()).toBeVisible(
      { timeout: 15_000 },
    )

    const ticketLink = page.getByRole('link', { name: 'Ticket' }).first()
    await expect(ticketLink).toBeVisible()
    const href = await ticketLink.getAttribute('href')
    expect(href).toMatch(
      /\/en\/events\/check-in\/RSV-[0-9A-F]{16}-[0-9A-F]{10}$/,
    )
    const code = href!.split('/').pop()!

    await ticketLink.click()
    await expect(
      page.getByRole('heading', { name: 'Your ticket' }),
    ).toBeVisible()
    await expect(page.getByText(eventTitle).first()).toBeVisible()
    await expect(page.getByText('Confirmed').first()).toBeVisible()
    await expect(page.getByText(code, { exact: true })).toBeVisible()
    await expect(page.getByText('Desk code:')).toBeVisible()
    await expect(page.getByRole('link', { name: 'House rules' })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'The waiver you accepted' }),
    ).toBeVisible()

    const qr = page.getByRole('img', { name: /Ticket code:/ })
    await expect(qr).toBeVisible()
    await expect
      .poll(
        () =>
          qr.evaluate(
            (image: HTMLImageElement) =>
              image.complete && image.naturalWidth > 0,
          ),
        { message: 'the QR image should load from the ticket endpoint' },
      )
      .toBe(true)

    const png = await context.request.get(
      `/api/registrations/ticket/${code}/qr`,
    )
    expect(png.status()).toBe(200)
    expect(png.headers()['content-type']).toBe('image/png')

    const forged = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')
    const refused = await context.request.get(
      `/api/registrations/ticket/${forged}/qr`,
    )
    expect(refused.status()).toBe(404)

    // The event's page now says so, and leads back to the ticket.
    await page.goto(eventPage)
    await expect(page.getByText('You are registered')).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Register', exact: true }),
    ).toHaveCount(0)
    await page.getByRole('link', { name: 'See your ticket' }).click()
    await expect(
      page.getByRole('link', { name: 'Ticket', exact: true }),
    ).toHaveAttribute('href', href!)
    // The form above the ticket has no event chosen: they hold this one.
    await expect(page).toHaveURL(/\/en\/account\/registrations$/)
    await expect(page.locator('#registration-event')).toHaveValue('')

    // A visitor with the URL is asked to sign in and come back, and sees
    // nothing of the ticket; a forged code is answered the same way.
    await context.clearCookies()
    for (const visited of [code, forged]) {
      await page.goto(`/en/events/check-in/${visited}`)
      const landed = new URL(page.url())
      expect(landed.pathname).toBe('/en/login/sign-in')
      expect(landed.searchParams.get('redirectTo')).toBe(
        `/en/events/check-in/${visited}`,
      )
    }
  })

  test('takes a visitor’s registration on its page, with no account, and sends them their ticket', async ({
    page,
  }) => {
    await stubTurnstile(page)
    const email = `walk-up-${Date.now().toString(36)}@example.test`
    await page.goto(
      `/en/events/${eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    )
    await page.getByLabel('Your name').fill('Walk-Up Visitor')
    await page.getByLabel('Email address').fill(email)
    await page.getByRole('checkbox', { name: /^I accept/ }).check()
    await page.getByRole('button', { name: 'Register' }).click()
    // `FormStatus` renders the notice twice, once for screen readers; the
    // visible alert is the one asserted.
    await expect(
      page.locator('[data-slot="alert-description"]').filter({
        hasText: `We sent the details to ${email}: your ticket, or your place on the waitlist, and how to pay where payment is due.`,
      }),
    ).toBeVisible()

    // The ticket comes by mail, and its link opens it with no session.
    const mail = await mailSink.waitFor(email)
    expect(mail.subject).toBe(`You are registered for ${eventTitle}`)
    const link = /https?:\/\/\S+\/events\/check-in\/\S+/.exec(mail.text)?.[0]
    expect(link).toBeTruthy()
    // The guest's own mail carries the key that cancels, beside the one that opens.
    expect(new URL(link!).searchParams.get('c')).toBeTruthy()
    await page.goto(link!)
    await expect(
      page.getByRole('heading', { name: 'Your ticket' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /^Cancel/ })).toBeVisible()
    // The view key alone, as a shared pass carries it, does not offer it.
    const shared = new URL(link!)
    shared.searchParams.delete('c')
    await page.goto(shared.toString())
    await expect(
      page.getByRole('heading', { name: 'Your ticket' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /^Cancel/ })).toHaveCount(0)
    await expect(page.getByText('Walk-Up Visitor').first()).toBeVisible()
    // A guest's registration: no account was made.
    const payload = await getPayloadClient()
    const accounts = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
    expect(accounts.totalDocs).toBe(0)
  })

  test('opens for a guest with no account from the link sent to them, with the phone wallets, and for nobody without its key', async ({
    page,
  }) => {
    const payload = await getPayloadClient()
    const event = await payload.findByID({
      collection: 'events',
      depth: 0,
      id: eventId,
      overrideAccess: true,
    })
    const sessions = () =>
      (event.sessions ?? []).map((session) => ({
        endTime: session.endTime,
        label: session.label,
        session: session.id ?? '',
        startTime: session.startTime,
      }))
    const guest = await payload.create({
      collection: 'registrations',
      data: {
        event: eventId,
        guest: {
          email: `visiting-${Date.now().toString(36)}@example.test`,
          locale: 'en',
          name: 'Visiting Guest',
        },
        party: [],
        sessions: sessions(),
        status: 'confirmed',
        waiver: { accepted: true, locale: 'en' },
      } as never,
      overrideAccess: true,
    })
    const code = guest.ticketCode!
    const key = computeTicketLinkKey(payload.secret, code)

    // The link the message carries opens the ticket with no session.
    await page.goto(`/en/events/check-in/${code}?k=${key}`)
    await expect(
      page.getByRole('heading', { name: 'Your ticket' }),
    ).toBeVisible()
    await expect(page.getByText('Visiting Guest').first()).toBeVisible()
    await expect(page.getByText(code, { exact: true })).toBeVisible()
    // Where the event is held, read beside the registration.
    await expect(page.locator('dd', { hasText: hallName })).toBeVisible()
    await expect(page.getByRole('img', { name: /Ticket code:/ })).toBeVisible()

    // Each phone wallet, from a link with the same key: Apple's pass is
    // a download, and Google's link goes to Google's save page.
    const apple = page.getByRole('link', { name: 'Add to Apple Wallet' })
    await expect(apple).toHaveAttribute(
      'href',
      `/api/registrations/ticket/${code}/wallet/apple?k=${key}`,
    )
    const downloading = page.waitForEvent('download')
    await apple.click()
    expect((await downloading).suggestedFilename()).toBe(`${code}.pkpass`)
    const google = page.getByRole('link', { name: 'Add to Google Wallet' })
    const toGoogle = await page.request.get(
      (await google.getAttribute('href'))!,
      { maxRedirects: 0 },
    )
    expect(toGoogle.status()).toBe(302)
    expect(toGoogle.headers().location).toMatch(
      /^https:\/\/pay\.google\.com\/gp\/v\/save\/[\w-]+\.[\w-]+\.[\w-]+$/,
    )

    // A key for another ticket, or none, opens nothing: sign in.
    const other = await payload.create({
      collection: 'registrations',
      data: {
        event: eventId,
        guest: { locale: 'en', name: 'Someone Else' },
        party: [],
        sessions: sessions(),
        status: 'confirmed',
        waiver: { accepted: true, locale: 'en' },
      } as never,
      overrideAccess: true,
    })
    for (const visited of [
      `${other.ticketCode}?k=${key}`,
      `${code}?k=${key.startsWith('A') ? 'B' : 'A'}${key.slice(1)}`,
    ]) {
      await page.goto(`/en/events/check-in/${visited}`)
      expect(new URL(page.url()).pathname).toBe('/en/login/sign-in')
    }
  })
})

import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

import type { Post } from '@/payload-types'
import type { Payload } from 'payload'

import { actionLinkIn, AuthFixtures, mailSink, tokenIn } from './fixtures/auth'
import { getPayloadClient, richText, uniqueSlug } from './fixtures/content'
import { panel } from './fixtures/test'

/**
 * A body with a paragraph and a banner block: the block is laid out by the
 * content module's mail renderer, which the app hands the newsletter.
 */
const bodyWithBanner = (text: string, banner: string): Post['content'] => {
  const base = richText<Post['content']>(text)
  return {
    ...base,
    root: {
      ...base.root,
      children: [
        ...base.root.children,
        {
          fields: {
            blockName: '',
            blockType: 'banner',
            content: richText(banner),
            id: 'e2e-banner',
            style: 'info',
          },
          format: '',
          type: 'block',
          version: 2,
        },
      ],
    },
  } as Post['content']
}

/** An issue's "Unsubscribe from all" link: the one with a token and no tag. */
const unsubscribeAllIn = (text: string): string =>
  (text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []).find(
    (url) => url.includes('token=') && !url.includes('tag='),
  )!

/**
 * The newsletter, end to end, through the mail sink: a footer subscription
 * becomes a confirmation request in the subscriber's language, the
 * confirmation page turns it into consent, publishing a post under the
 * tag records one issue behind the cancel window and a later edit
 * records none, the issue reaches the subscriber as a rendered message
 * with a working unsubscribe link, sending again is a staff action with a
 * reason that no author is offered, and the unsubscribe link ends it.
 * Without `EMAIL_SINK_DIR` there is no bulk transport to observe, so the
 * suite skips rather than asserting on nothing.
 */

// The tests are one story: the subscriber the first creates is the one
// the later ones mail and unsubscribe.
test.describe.configure({ mode: 'serial' })

test.describe('newsletter', () => {
  let payload: Payload
  const auth = new AuthFixtures()
  const email = `e2e-subscriber-${randomUUID().slice(0, 8)}@example.org`
  const tagSlug = uniqueSlug('tag')
  let tagId: string
  let postId: string
  let subscribed = false

  const getIssues = (id: string) =>
    payload.find({
      collection: 'issues',
      where: { 'source.value': { equals: id } },
      depth: 0,
      sort: 'createdAt',
      overrideAccess: true,
    })

  test.beforeAll(async () => {
    test.skip(
      !mailSink.dir(),
      'EMAIL_SINK_DIR is unset: set it and restart the server. A skip is not a pass.',
    )
    payload = await getPayloadClient()

    const tag = await payload.create({
      collection: 'tags',
      data: {
        newsletter: {
          description: 'Noticias de la sociedad, una vez al mes',
          frequency: 'immediate',
          subscribable: true,
        },
        slug: tagSlug,
        title: 'Carta mensual',
      },
      locale: 'es',
      overrideAccess: true,
    })
    tagId = tag.id
    await payload.update({
      collection: 'tags',
      id: tagId,
      data: { title: 'Monthly letter' },
      locale: 'en',
      overrideAccess: true,
    })
  })

  test.afterAll(async () => {
    if (!payload) return
    if (postId) {
      await payload.delete({
        collection: 'issues',
        where: { 'source.value': { equals: postId } },
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'posts',
        id: postId,
        overrideAccess: true,
      })
    }
    await payload.delete({
      collection: 'subscribers',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    await payload.delete({
      collection: 'suppressions',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    if (tagId) {
      await payload.delete({
        collection: 'tags',
        id: tagId,
        overrideAccess: true,
      })
    }
    await auth.cleanup()
  })

  test('subscribing mails a confirmation request in the page language, and confirming records consent', async ({
    page,
    request,
  }) => {
    const before = mailSink.latestFor(email)?.file
    const response = await request.post('/api/subscribers/subscribe', {
      data: { email, locale: 'es', source: 'e2e', tags: [tagSlug] },
      // Cloudflare's dummy token, which the test secret the Playwright-started
      // server verifies with accepts (see the config). A server with a real
      // secret answers 403, the one outcome the endpoint reports.
      headers: { 'x-captcha-response': 'XXXX.DUMMY.TOKEN.XXXX' },
    })
    if (response.status() === 403) {
      // The captcha's own reason is in the server's log, not the answer.
      test.skip(
        true,
        'the running server refused the captcha; let Playwright start the server. A skip is not a pass.',
      )
    }
    expect(response.status()).toBe(200)

    const mail = await mailSink.waitFor(email, { after: before })
    expect(mail.subject).toBe('Confirme su suscripción')
    expect(mail.text).toContain('Carta mensual')
    expect(mail.html).toContain('lang="es"')

    const link = actionLinkIn(mail.text)
    expect(new URL(link).pathname).toBe('/es/newsletter/confirm')

    // A scanner fetching the link confirms nothing: consent needs the click.
    await page.goto(link)
    await expect(
      page.getByRole('heading', { name: 'Confirme su suscripción' }),
    ).toBeVisible()
    const beforeClick = await payload.find({
      collection: 'subscribers',
      where: { email: { equals: email } },
      depth: 0,
      overrideAccess: true,
    })
    expect(beforeClick.docs[0]?.subscriptions?.[0]?.status).toBe('pending')
    // A subscriber, and no account.
    const accounts = await payload.count({
      collection: 'users',
      where: { email: { equals: email } },
      overrideAccess: true,
    })
    expect(accounts.totalDocs).toBe(0)

    await page.getByRole('button', { name: 'Confirmar suscripción' }).click()
    await expect(
      page.getByText('Gracias. Su suscripción está confirmada.'),
    ).toBeVisible()

    const confirmed = await payload.find({
      collection: 'subscribers',
      where: { email: { equals: email } },
      depth: 0,
      overrideAccess: true,
    })
    const subscriber = confirmed.docs[0]!
    expect(subscriber.preferredLocale).toBe('es')
    expect(subscriber.subscriptions?.[0]).toMatchObject({
      status: 'subscribed',
      tag: tagId,
    })
    expect(subscriber.subscriptions?.[0]?.confirmedAt).toBeTruthy()
    subscribed = true

    // The token was consumed: the same link no longer confirms anything.
    const replay = await request.post('/api/subscribers/confirm-subscription', {
      data: { token: tokenIn(link) },
    })
    expect(replay.status()).toBe(400)
  })

  test('publishing a post under the tag records one issue behind the cancel window, and an edit records none', async () => {
    test.skip(!subscribed, 'needs the subscriber the first test confirms')

    const draft = await payload.create({
      collection: 'posts',
      data: {
        _status: 'draft',
        content: bodyWithBanner(
          'Noticias del mes desde la sociedad.',
          'La reunión es el domingo.',
        ),
        kind: 'article',
        slug: uniqueSlug('post'),
        title: 'Carta de septiembre',
        tags: [tagId],
      },
      locale: 'es',
      overrideAccess: true,
    })
    postId = draft.id
    await payload.update({
      collection: 'posts',
      id: postId,
      data: {
        content: richText<Post['content']>(
          'News of the month from the Organization.',
        ),
        title: 'September letter',
      },
      draft: true,
      locale: 'en',
      overrideAccess: true,
    })
    expect((await getIssues(postId)).totalDocs).toBe(0)

    const before = Date.now()
    await payload.update({
      collection: 'posts',
      id: postId,
      data: { _status: 'published' },
      overrideAccess: true,
    })

    const first = await getIssues(postId)
    expect(first.totalDocs).toBe(1)
    const issue = first.docs[0]!
    expect(issue.status).toBe('scheduled')
    expect(issue.kind).toBe('publish')
    expect(issue.tags).toEqual([tagId])
    const sendAt = new Date(issue.sendAt!).getTime()
    expect(sendAt - before).toBeGreaterThanOrEqual(14 * 60_000)
    expect(sendAt - before).toBeLessThanOrEqual(16 * 60_000)

    // An edit after publishing changes the page and nothing in any inbox,
    // and publishing the other language is not a second first publish.
    await payload.update({
      collection: 'posts',
      id: postId,
      data: { title: 'September letter, corrected' },
      locale: 'en',
      overrideAccess: true,
    })
    await payload.update({
      collection: 'posts',
      id: postId,
      data: { _status: 'published' },
      locale: 'es',
      overrideAccess: true,
    })
    expect((await getIssues(postId)).totalDocs).toBe(1)
  })

  test('the issue reaches the subscriber as a rendered message in their language, with the content as of the send', async () => {
    test.skip(!subscribed, 'needs the subscriber the first test confirms')

    const [issue] = (await getIssues(postId)).docs
    const before = mailSink.latestFor(email)?.file

    // The job is queued behind the cancel window and the runner leaves it
    // until then; moving its time up and running it is what the scheduler
    // does once the window has passed.
    const jobs = await payload.find({
      collection: 'payload-jobs',
      where: { 'input.issueId': { equals: String(issue!.id) } },
      depth: 0,
      overrideAccess: true,
    })
    expect(jobs.totalDocs).toBe(1)
    expect(new Date(jobs.docs[0]!.waitUntil!).getTime()).toBeGreaterThan(
      Date.now(),
    )
    await payload.update({
      collection: 'payload-jobs',
      id: jobs.docs[0]!.id,
      data: { waitUntil: new Date().toISOString() },
      overrideAccess: true,
    })
    await payload.jobs.runByID({ id: jobs.docs[0]!.id, overrideAccess: true })

    const mail = await mailSink.waitFor(email, { after: before })
    expect(mail.subject).toBe('Carta de septiembre')
    expect(mail.text).toContain('Noticias del mes desde la sociedad.')
    // The banner block, laid out by the content module's mail renderer.
    expect(mail.text).toContain('La reunión es el domingo.')
    expect(mail.html).toContain('border-left:4px solid')
    expect(mail.html).toContain('lang="es"')
    // The copy of the page, in the reader's language, at the post's
    // stored address: its kind's segment and its slug.
    expect(mail.html).toContain('/es/articles/')

    const sent = await payload.findByID({
      collection: 'issues',
      id: issue!.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(sent.status).toBe('sent')
    expect(sent.sentAt).toBeTruthy()
    expect(sent.failedCount).toBe(0)
    expect(sent.recipientCount).toBe(1)
    // The message as sent is kept on the issue, per language.
    const content = sent.content as Record<
      string,
      { html: string; subject: string }
    >
    expect(content.es?.subject).toBe('Carta de septiembre')
    expect(content.en?.subject).toBe('September letter, corrected')
    expect(content.es?.html).toContain('Noticias del mes')

    const url = new URL(unsubscribeAllIn(mail.text))
    expect(url.pathname).toBe('/api/subscribers/unsubscribe')
    expect(url.searchParams.get('locale')).toBe('es')
    // The footer names the topic and has a link that leaves only it, by the
    // tag's id, which a renamed slug does not change.
    expect(mail.text).toContain('porque te suscribiste a Carta mensual en')
    expect(new URL(actionLinkIn(mail.text)).searchParams.get('tag')).toBe(
      String(tagId),
    )
  })

  test('sending again is a staff action with a reason, cancellable inside the window', async ({
    context,
    page,
  }) => {
    test.skip(!subscribed, 'needs the subscriber the first test confirms')

    await auth.signInAsAdmin(context)

    const preview = await context.request.post('/api/issues/preview', {
      data: { collection: 'posts', id: postId },
    })
    expect(preview.status()).toBe(200)
    expect(await preview.json()).toMatchObject({
      estimated: false,
      published: true,
      recipients: 1,
      tags: 1,
    })

    const refused = await context.request.post('/api/issues/resend', {
      data: { collection: 'posts', id: postId },
      failOnStatusCode: false,
    })
    expect(refused.status()).toBe(400)

    // The post's newsletter panel asks who it would reach, then the
    // reason, and schedules it. A click before hydration is dropped, so
    // the first is retried while it has not taken. The admin renders a
    // group's fields once it is in view, and the panel sits below the
    // sidebar's fold.
    await page.goto(panel(`/collections/posts/${postId}`))
    const asked = page.getByText(
      'Send again to 1 subscriber? It mails after the cancel window.',
    )
    await expect(async () => {
      if (!(await asked.isVisible())) {
        await page.locator('#field-newsletter').scrollIntoViewIfNeeded()
        await page
          .getByRole('button', { name: 'Send again…', exact: true })
          .click()
      }
      await expect(asked).toBeVisible({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    await page
      .getByLabel('Why it is being sent again (recorded)')
      .fill('The link was wrong.')
    await page.getByRole('button', { name: 'Send again', exact: true }).click()
    await expect(page.getByText(/^Scheduled\. It mails at /)).toBeVisible()

    const issues = await getIssues(postId)
    expect(issues.totalDocs).toBe(2)
    expect(issues.docs.find((doc) => doc.kind === 'resend')).toMatchObject({
      reason: 'The link was wrong.',
      status: 'scheduled',
    })

    // Cancelled inside the window: no trace, and the job finds nothing.
    await page
      .getByText(/^Mails at /)
      .getByRole('button', { name: 'Cancel', exact: true })
      .click()
    await expect(
      page.getByText('Cancelled. Nothing will be sent.'),
    ).toBeVisible()
    expect((await getIssues(postId)).totalDocs).toBe(1)
  })

  test('staff preview the mail and send a test of it to their own address', async ({
    context,
  }) => {
    test.skip(!subscribed, 'needs the post the earlier tests published')

    const admin = await auth.signInAsAdmin(context)
    const after = mailSink.latestFor(admin.email)?.file
    const subject = '[Prueba] Carta de septiembre'

    const shown = await context.request.post('/api/issues/test', {
      data: { collection: 'posts', id: postId, locale: 'es', preview: true },
    })
    expect(shown.status()).toBe(200)
    const preview = (await shown.json()) as { html: string; subject: string }
    expect(preview.subject).toBe(subject)
    expect(preview.html).toContain('Noticias del mes')
    expect(preview.html).toContain('Leer en ')

    const sent = await context.request.post('/api/issues/test', {
      data: { collection: 'posts', id: postId, locale: 'es' },
    })
    expect(sent.status()).toBe(200)
    await expect
      .poll(
        () =>
          mailSink
            .all(admin.email, after)
            .filter((mail) => mail.subject === subject).length,
        { timeout: 20_000 },
      )
      .toBe(1)
    // A test schedules nothing for subscribers.
    expect((await getIssues(postId)).totalDocs).toBe(1)
  })

  test('an author sees how the send works, not what was sent, and is not offered to send again', async ({
    context,
    page,
  }) => {
    test.skip(!subscribed, 'needs the post the earlier tests published')

    await auth.signInAs(context, 'content:author')
    await page.goto(panel(`/collections/posts/${postId}`))
    await page.locator('#field-newsletter').scrollIntoViewIfNeeded()
    // An author cannot read the issues, so the panel says how the send
    // works, never that nothing was sent.
    await expect(
      page.getByText(/^Mails once, to the subscribers/),
    ).toBeVisible()
    await expect(page.getByText('Nothing sent.')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Send again…', exact: true }),
    ).toHaveCount(0)
  })

  test('an event has the tags and the newsletter controls a post has, and the reminder setting', async ({
    context,
    page,
  }) => {
    const event = await payload.create({
      collection: 'events',
      data: {
        sessions: [
          {
            capacity: 5,
            endTime: '2027-11-02T02:00:00.000Z',
            startTime: '2027-11-02T00:00:00.000Z',
          },
        ],
        slug: uniqueSlug('event'),
        title: 'Open day',
      } as never,
      draft: true,
      overrideAccess: true,
    })
    try {
      await auth.signInAs(context, 'reservation:administrator')
      await page.goto(panel(`/collections/events/${event.id}`))
      await page.locator('#field-newsletter').scrollIntoViewIfNeeded()
      await expect(page.locator('#field-tags')).toBeVisible()
      await expect(
        page.locator('#field-newsletter__sendOnPublish'),
      ).toBeChecked()
      await expect(page.locator('#field-newsletter__visibility')).toBeVisible()
      await expect(
        page.getByText('Days before the event to remind subscribers'),
      ).toBeVisible()
      await page.locator('#field-newsletter__remindDaysBefore').fill('3')
      await page.getByRole('button', { name: 'Save Draft' }).click()
      await expect
        .poll(
          async () =>
            (
              (await payload.findByID({
                collection: 'events',
                draft: true,
                id: event.id,
                overrideAccess: true,
              })) as { newsletter?: { remindDaysBefore?: number } }
            ).newsletter?.remindDaysBefore,
        )
        .toBe(3)
    } finally {
      await payload.delete({
        collection: 'events',
        id: event.id,
        overrideAccess: true,
      })
    }
  })

  test('the unsubscribe link ends the subscription and suppresses the address', async ({
    page,
    request,
  }) => {
    test.skip(!subscribed, 'needs the subscriber the first test confirms')

    const issue = mailSink.latestFor(email)!
    const link = unsubscribeAllIn(issue.text)

    // A person's client opening the header link is redirected to the page.
    const redirect = await request.get(link, { maxRedirects: 0 })
    expect(redirect.status()).toBe(303)
    const location = redirect.headers().location!
    expect(new URL(location).pathname).toBe('/es/newsletter/unsubscribe')

    // Opening the page changes nothing, since mail gateways open links in
    // a browser that runs scripts: only the button unsubscribes.
    await page.goto(location)
    const leave = page.getByRole('button', { name: 'Darse de baja' })
    await expect(leave).toBeEnabled()
    const before = await payload.find({
      collection: 'subscribers',
      where: { email: { equals: email } },
      depth: 0,
      overrideAccess: true,
    })
    expect(before.docs[0]?.subscriptions?.[0]?.status).toBe('subscribed')

    await leave.click()
    await expect(page.getByText('Se ha dado de baja.')).toBeVisible()

    const after = await payload.find({
      collection: 'subscribers',
      where: { email: { equals: email } },
      depth: 0,
      overrideAccess: true,
    })
    expect(after.docs[0]?.subscriptions?.[0]?.status).toBe('unsubscribed')

    const suppression = await payload.find({
      collection: 'suppressions',
      where: { email: { equals: email } },
      depth: 0,
      overrideAccess: true,
    })
    expect(suppression.docs[0]?.reason).toBe('unsubscribed')

    // The provider's one-click POST on the same URL is idempotent.
    const again = await request.post(link)
    expect(again.status()).toBe(200)
  })
})

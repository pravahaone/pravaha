import { AuthFixtures } from './fixtures/auth'
import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile, turnstileIssued } from './fixtures/turnstile'

/**
 * A form an editor builds is the one thing on the site a stranger writes
 * to. The page sends it; the collection guards it (`assertCanSubmitForm`), so a
 * program posting to the API meets the same guard as the page. The challenge
 * is answered with Cloudflare's dummy token, which the always-pass secret the
 * Playwright-started server verifies with accepts; the verification itself
 * is the content plugin's `test/assert-can-submit-form.test.ts`.
 */
test.describe('a form on a page', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let formId: number | string
  let slug: string
  let unrecordedSlug: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Thank you, it has reached us.'),
        confirmationType: 'message',
        fields: [
          {
            blockType: 'text',
            label: 'Your name',
            name: 'name',
            required: true,
          },
          {
            blockType: 'textarea',
            label: 'Your message',
            name: 'message',
            required: true,
          },
        ],
        submitButtonLabel: 'Send',
        title: uniqueSlug('form'),
      },
      overrideAccess: true,
    })
    formId = form.id
    fixtures.track('forms', form.id)

    slug = uniqueSlug('form-page')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'formBlock', enableIntro: false, form: form.id }],
        slug,
        title: `E2E ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)

    // The same form, set not to record who sent it.
    const unrecorded = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Thank you, it has reached us.'),
        confirmationType: 'message',
        doNotRecordSender: true,
        fields: [
          {
            blockType: 'textarea',
            label: 'Your message',
            name: 'message',
            required: true,
          },
        ],
        submitButtonLabel: 'Send',
        title: uniqueSlug('form'),
      },
      overrideAccess: true,
    })
    fixtures.track('forms', unrecorded.id)
    unrecordedSlug = uniqueSlug('form-page')
    const unrecordedPage = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [
          { blockType: 'formBlock', enableIntro: false, form: unrecorded.id },
        ],
        slug: unrecordedSlug,
        title: `E2E ${unrecordedSlug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', unrecordedPage.id)
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'form-submissions',
      overrideAccess: true,
      where: { form: { equals: formId } },
    })
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('a signed-in member reads whether the form records who sent it', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, null)
    await page.goto(`/en/${slug}`)
    await expect(page.getByText(/^Sending as .+\.$/)).toBeVisible()

    await page.goto(`/en/${unrecordedSlug}`)
    await expect(
      page.getByText('This form does not record who sent it.'),
    ).toBeVisible()
    await expect(page.getByText(/^Sending as /)).toHaveCount(0)
  })

  test('a visitor sends it and is told so', async ({ page }) => {
    await stubTurnstile(page)
    await page.goto(`/en/${slug}`)
    await page.getByLabel('Your name').fill('A Visitor')
    await page.getByLabel('Your message').fill('When are you open?')
    await turnstileIssued(page)
    await page.getByRole('button', { name: 'Send' }).click()

    const thanks = page.getByText('Thank you, it has reached us.')
    // A server that cannot reach Cloudflare, or one with a real secret,
    // refuses the dummy token: reported, never passed.
    const refused = page.getByRole('alert').filter({ hasText: /verification/i })
    await expect(thanks.or(refused)).toBeVisible()
    test.skip(
      await refused.isVisible(),
      'the running server refused the captcha; let Playwright start the server, with Cloudflare reachable. A skip is not a pass.',
    )
    await expect(thanks).toBeVisible()

    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'form-submissions',
      overrideAccess: true,
      where: { form: { equals: formId } },
    })
    expect(docs).toHaveLength(1)
    // The page's language, which its acknowledgment is written in.
    expect((docs[0] as { locale?: string }).locale).toBe('en')
    expect(docs[0]?.submissionData).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name', value: 'A Visitor' }),
      ]),
    )
  })

  test('a program that fills the field no person sees is refused, and nothing is stored', async ({
    request,
  }) => {
    const payload = await getPayloadClient()
    const before = await payload.count({
      collection: 'form-submissions',
      overrideAccess: true,
      where: { form: { equals: formId } },
    })

    const answer = await request.post('/api/form-submissions', {
      data: {
        form: formId,
        submissionData: [
          { field: 'name', value: 'A Program' },
          { field: 'message', value: 'Buy now' },
        ],
        website: 'https://spam.example',
      },
    })
    expect(answer.status()).toBe(400)
    const body = (await answer.json()) as {
      errors?: { data?: { refusal?: { key?: string } } }[]
    }
    expect(body.errors?.[0]?.data?.refusal?.key).toBe(
      'content.form.refusals.notSent',
    )

    const after = await payload.count({
      collection: 'form-submissions',
      overrideAccess: true,
      where: { form: { equals: formId } },
    })
    expect(after.totalDocs).toBe(before.totalDocs)
  })

  test('a visitor whose check finishes late sends it once it has', async ({
    page,
  }) => {
    // The stand-in's script comes late, as on a slow connection.
    await stubTurnstile(page, { delayMs: 2000 })
    let sent = false
    await page.route('**/api/form-submissions?*', async (route) => {
      sent = true
      await route.fulfill({
        body: JSON.stringify({ doc: {} }),
        contentType: 'application/json',
        status: 201,
      })
    })
    await page.goto(`/en/${slug}`)
    await page.getByLabel('Your name').fill('A Visitor')
    await page.getByLabel('Your message').fill('When are you open?')
    await turnstileIssued(page)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect.poll(() => sent).toBe(true)
  })
})

test.describe('a select field on a page', () => {
  const fixtures = new Fixtures()
  let slug: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Thank you.'),
        confirmationType: 'message',
        fields: [
          {
            blockType: 'select',
            defaultValue: 'other',
            label: 'What is this about?',
            name: 'topic',
            options: [
              { label: 'A book', value: 'books' },
              { label: 'Something else', value: 'other' },
            ],
          },
        ],
        submitButtonLabel: 'Send',
        title: uniqueSlug('form'),
      },
      overrideAccess: true,
    })
    fixtures.track('forms', form.id)

    slug = uniqueSlug('form-page')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'formBlock', enableIntro: false, form: form.id }],
        slug,
        title: `E2E ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
  })

  test('starts on the editor’s default, by its label, and takes another', async ({
    page,
  }) => {
    await page.goto(`/en/${slug}`)
    const topic = page.getByRole('combobox', { name: 'What is this about?' })
    await expect(topic).toContainText('Something else')
    await topic.click()
    await page.getByRole('option', { name: 'A book' }).click()
    await expect(topic).toContainText('A book')
  })
})

/** A signed-in member is not asked again for what their account holds. */
test.describe('a form a member is signed in to', () => {
  const fixtures = new Fixtures()
  const auth = new AuthFixtures()
  let slug: string
  let unrecordedSlug: string

  // A page with a name, an address and a message to ask, and the form's
  // setting for whether it records who sent it.
  const formPage = async (doNotRecordSender: boolean) => {
    const payload = await getPayloadClient()
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Thank you.'),
        confirmationType: 'message',
        doNotRecordSender,
        fields: [
          { blockType: 'text', label: 'Your name', name: 'name' },
          { blockType: 'email', label: 'Your email', name: 'email' },
          { blockType: 'textarea', label: 'Your message', name: 'message' },
        ],
        submitButtonLabel: 'Send',
        title: uniqueSlug('form'),
      },
      overrideAccess: true,
    })
    fixtures.track('forms', form.id)
    const pageSlug = uniqueSlug('form-page')
    const page = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        hero: { type: 'none' },
        layout: [{ blockType: 'formBlock', enableIntro: false, form: form.id }],
        slug: pageSlug,
        title: `E2E ${pageSlug}`,
      },
      draft: false,
      overrideAccess: true,
    })
    fixtures.track('pages', page.id)
    return pageSlug
  }

  test.beforeAll(async () => {
    slug = await formPage(false)
    unrecordedSlug = await formPage(true)
  })

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('has their name and address filled in, which they may change', async ({
    context,
    page,
  }) => {
    const member = await auth.signInAs(context, null)
    const payload = await getPayloadClient()
    const account = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: member.id,
      overrideAccess: true,
    })
    await page.goto(`/en/${slug}`)
    await expect(page.getByLabel('Your email')).toHaveValue(member.email)
    await expect(page.getByLabel('Your name')).toHaveValue(account.name!)
    await expect(page.getByLabel('Your message')).toHaveValue('')

    await page.getByLabel('Your email').fill('another@example.org')
    await expect(page.getByLabel('Your email')).toHaveValue(
      'another@example.org',
    )
  })

  test('is empty where the form records no sender', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, null)
    await page.goto(`/en/${unrecordedSlug}`)
    // Shown once the page knows who is signed in, so nothing is filled after.
    await expect(
      page.getByText('This form does not record who sent it.'),
    ).toBeVisible()
    await expect(page.getByLabel('Your email')).toHaveValue('')
    await expect(page.getByLabel('Your name')).toHaveValue('')
  })

  test('is empty for a visitor', async ({ page }) => {
    await page.goto(`/en/${slug}`)
    await expect(page.getByLabel('Your message')).toBeVisible()
    await expect(page.getByLabel('Your email')).toHaveValue('')
    await expect(page.getByLabel('Your name')).toHaveValue('')
  })
})

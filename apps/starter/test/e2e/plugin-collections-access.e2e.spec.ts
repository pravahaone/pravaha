import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Collections that come from a Payload plugin name only some of their
 * operations, and Payload answers the rest with "any signed-in user". Here
 * every account holder is a user, so a member could write redirects and
 * forms, and (the form plugin tells staff by `req.user.collection`) read
 * every form submission. `plugins/packages/content/src/plugins` names every
 * operation; these hold it through the REST API a member's session reaches.
 */
test.describe('what an account holder cannot do to a plugin’s collections', () => {
  const auth = new AuthFixtures()
  let submissionId: number | string
  let formId: number | string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: {
          root: {
            type: 'root',
            children: [
              {
                type: 'paragraph',
                children: [
                  {
                    type: 'text',
                    detail: 0,
                    format: 0,
                    mode: 'normal',
                    style: '',
                    text: 'Received.',
                    version: 1,
                  },
                ],
                direction: 'ltr',
                format: '',
                indent: 0,
                textFormat: 0,
                version: 1,
              },
            ],
            direction: 'ltr',
            format: '',
            indent: 0,
            version: 1,
          },
        },
        confirmationType: 'message',
        emails: [
          {
            emailFrom: 'site@example.test',
            emailTo: 'office@example.test',
            subject: 'A message',
          },
        ],
        fields: [{ name: 'message', blockType: 'text', label: 'Message' }],
        title: `Access check ${Date.now().toString(36)}`,
      } as never,
      overrideAccess: true,
    })
    formId = form.id
    const submission = await payload.create({
      collection: 'form-submissions',
      data: {
        form: form.id,
        submissionData: [{ field: 'message', value: 'a private message' }],
      } as never,
      overrideAccess: true,
    })
    submissionId = submission.id
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload
      .delete({
        collection: 'form-submissions',
        id: submissionId,
        overrideAccess: true,
      })
      .catch(() => null)
    await payload
      .delete({ collection: 'forms', id: formId, overrideAccess: true })
      .catch(() => null)
    await auth.cleanup()
  })

  test('reads no form submission, and not who a form notifies', async ({
    context,
  }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)

    const list = await context.request.get('/api/form-submissions?limit=5', {
      failOnStatusCode: false,
    })
    const listed = list.ok()
      ? ((await list.json()) as { docs: unknown[] }).docs
      : []
    expect(listed, 'a member must read no submission').toHaveLength(0)

    const one = await context.request.get(
      `/api/form-submissions/${submissionId}`,
      { failOnStatusCode: false },
    )
    expect(one.ok()).toBe(false)

    const form = await context.request.get(`/api/forms/${formId}`)
    expect(form.ok(), 'a form is public: a page renders it').toBe(true)
    // Payload answers an array the caller may not read with no rows.
    expect(
      ((await form.json()) as { emails?: unknown[] }).emails ?? [],
      'who a form notifies is not a member’s to read',
    ).toEqual([])
  })

  test('writes no redirect and no form, and deletes nothing', async ({
    context,
  }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)
    const refused = async (
      method: 'delete' | 'patch' | 'post',
      path: string,
      data?: unknown,
    ) => {
      const response = await context.request[method](path, {
        data,
        failOnStatusCode: false,
      })
      expect(response.ok(), `${method.toUpperCase()} ${path}`).toBe(false)
    }

    await refused('post', '/api/redirects', {
      from: `/hijacked-${Date.now().toString(36)}`,
      to: { type: 'custom', url: 'https://example.test/elsewhere' },
      type: '307',
    })
    await refused('post', '/api/forms', { title: 'Mine now' })
    await refused('patch', `/api/forms/${formId}`, { title: 'Mine now' })
    await refused('delete', `/api/forms/${formId}`)
    await refused('delete', `/api/form-submissions/${submissionId}`)

    const payload = await getPayloadClient()
    const redirects = await payload.find({
      collection: 'redirects',
      where: { from: { like: '/hijacked-' } },
      overrideAccess: true,
    })
    expect(redirects.totalDocs).toBe(0)
    await expect(
      payload.findByID({
        collection: 'forms',
        id: formId,
        overrideAccess: true,
      }),
    ).resolves.toMatchObject({ id: formId })
  })

  test('reaches none of Payload’s own collections', async ({ context }) => {
    // They take no access from a config and default to "any signed-in
    // user"; deny-by-default access refuses for them whatever its mode.
    const member = await auth.createUser()
    await auth.signIn(context, member)

    const locks = await context.request.get('/api/payload-locked-documents', {
      failOnStatusCode: false,
    })
    expect(locks.ok(), 'who is editing what is not a member’s').toBe(false)

    const lock = await context.request.post('/api/payload-locked-documents', {
      data: { globalSlug: 'header' },
      failOnStatusCode: false,
    })
    expect(lock.ok(), 'a member locks nothing').toBe(false)

    const stats = await context.request.get('/api/globals/payload-jobs-stats', {
      failOnStatusCode: false,
    })
    expect(stats.ok()).toBe(false)
    const tampered = await context.request.post(
      '/api/globals/payload-jobs-stats',
      { data: { stats: { scheduledRuns: {} } }, failOnStatusCode: false },
    )
    expect(
      tampered.ok(),
      'the job queue’s schedule state is not a member’s to rewrite',
    ).toBe(false)
  })

  test('a visitor still submits a form', async ({ request }) => {
    const response = await request.post('/api/form-submissions', {
      data: {
        form: formId,
        submissionData: [{ field: 'message', value: 'hello' }],
      },
      failOnStatusCode: false,
      // A visitor's submission is challenged (`assertCanSubmitForm`); the
      // Playwright-started server verifies with Cloudflare's always-pass
      // secret, which takes this token. A server with a real secret answers
      // 403, and that is the one outcome reported rather than passed.
      headers: { 'x-captcha-response': 'XXXX.DUMMY.TOKEN.XXXX' },
    })
    if (response.status() === 403) {
      test.skip(
        true,
        'the running server refused the captcha; let Playwright start the server. A skip is not a pass.',
      )
    }
    expect(response.status()).toBe(201)
    const { doc } = (await response.json()) as { doc: { id: number | string } }
    const payload = await getPayloadClient()
    await payload.delete({
      collection: 'form-submissions',
      id: doc.id,
      overrideAccess: true,
    })
  })
})

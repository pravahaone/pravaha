import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import configPromise from '@/payload.config'

/**
 * A burst of posts to a form whose emails and routes mail staff is answered
 * at once: each post holds the form's row until it commits, so whatever its
 * mail reads before then (the site's name among it) is read inside the
 * post's own transaction, never on a second connection the pool may not
 * have, and what it sends goes after the commit.
 */

let payload: Payload
const stamp = Date.now().toString(36)
let formId: number | string | undefined

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

afterAll(async () => {
  if (formId !== undefined) {
    await payload.delete({
      collection: 'form-submissions',
      overrideAccess: true,
      where: { form: { equals: formId } },
    })
    await payload.delete({
      collection: 'forms',
      id: formId,
      overrideAccess: true,
    })
  }
})

const text = (value: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', text: value, version: 1 }],
        version: 1,
      },
    ],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
})

describe('a burst of posts to a form with a route', () => {
  it('is answered at once, every post kept', async () => {
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: text('Thank you.'),
        confirmationType: 'message',
        fields: [
          { blockType: 'text', label: 'Your name', name: 'name' },
          { blockType: 'textarea', label: 'Message', name: 'message' },
        ],
        // No sender of its own, so each email reads the site's at send time.
        emails: [
          { emailTo: `staff-${stamp}@example.test`, subject: `Burst ${stamp}` },
        ],
        routes: [{ to: [{ email: `office-${stamp}@example.test` }] }],
        submitButtonLabel: 'Send',
        title: `Burst ${stamp}`,
      } as never,
      overrideAccess: true,
    })
    formId = form.id

    const started = Date.now()
    const answers = await Promise.allSettled(
      Array.from({ length: 14 }, (_, index) =>
        payload.create({
          collection: 'form-submissions',
          data: {
            form: form.id,
            submissionData: [
              { field: 'name', value: `Visitor ${index}` },
              { field: 'message', value: 'Hello' },
            ],
          } as never,
          overrideAccess: true,
        }),
      ),
    )

    expect(
      answers.flatMap((answer) =>
        answer.status === 'rejected' ? [String(answer.reason)] : [],
      ),
    ).toEqual([])
    expect(Date.now() - started).toBeLessThan(10_000)
  }, 90_000)
})

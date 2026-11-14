import type { Page } from '@playwright/test'

import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * A form that shows the visitor where the answer already is (issue 202's
 * first two candidates): the answer an editor wrote for a topic, the moment
 * it is chosen, and the pages of the site that match what they are writing.
 * Neither stands in the way of sending.
 */
test.describe('a form that guides before the visitor writes', () => {
  const fixtures = new Fixtures()
  const word = `zanthor${Date.now().toString(36)}`
  let slug: string
  let answerTitle: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const answering = await fixtures.page({
      bodyText: `Everything about ${word} and quilvex, for whoever asks.`,
    })
    answerTitle = answering.title
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Received.'),
        confirmationType: 'message',
        fields: [
          {
            blockType: 'select',
            label: 'What is this about?',
            name: 'topic',
            options: [
              {
                answer: 'The shop takes orders and ships.',
                answerLinkLabel: 'Visit the shop',
                answerUrl: '/store',
                label: 'Buying a book',
                value: 'books',
              },
              { label: 'Something else', value: 'other' },
            ],
          },
          { blockType: 'textarea', label: 'Your message', name: 'message' },
        ],
        submitButtonLabel: 'Send',
        suggestPages: true,
        title: uniqueSlug('guided-form'),
      } as never,
      overrideAccess: true,
    })
    fixtures.track('forms', form.id)
    slug = uniqueSlug('guided-form-page')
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

  const choose = async (page: Page, label: string, option: string) => {
    await page.getByLabel(label).click()
    await page.getByRole('option', { name: option, exact: true }).click()
  }

  test('a topic chosen shows where its answer is, in the page’s language', async ({
    page,
  }) => {
    await page.goto(`/en/${slug}`)
    await choose(page, 'What is this about?', 'Buying a book')
    const answer = page.locator('[data-form-answer]')
    await expect(answer).toContainText('The shop takes orders and ships.')
    await expect(
      answer.getByRole('link', { name: 'Visit the shop' }),
    ).toHaveAttribute('href', '/en/store')

    await choose(page, 'What is this about?', 'Something else')
    await expect(answer).toHaveCount(0)
  })

  test('what is written is met with the pages that may answer it', async ({
    page,
  }) => {
    await page.goto(`/en/${slug}`)
    await page
      .getByLabel('Your message')
      .fill(`Could you tell me more about ${word} and quilvex please?`)
    const offered = page.locator('[data-form-suggestions]')
    await expect(offered).toBeVisible({ timeout: 10_000 })
    await expect(offered.getByRole('link', { name: answerTitle })).toBeVisible()
    // Still a form to send.
    await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled()
  })
})

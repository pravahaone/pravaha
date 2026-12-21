import type { Page } from '@playwright/test'

import {
  Fixtures,
  getPayloadClient,
  richText,
  uniqueSlug,
} from './fixtures/content'
import { expect, test } from './fixtures/test'
import { stubTurnstile, turnstileIssued } from './fixtures/turnstile'

/**
 * A form an editor builds with a country and a state: the countries are
 * named in the visitor's language, the state follows the country chosen in
 * the same form (a list where the country keeps one, nothing where its
 * addresses have no state), and the submission holds the country's code and
 * the state's name as the post reads it. What the page sends is read off
 * the request and answered here: whether the server keeps a submission is
 * the form block's own spec, and a captcha the running server refuses
 * would otherwise turn these into skips.
 */
test.describe('a form’s country and state', () => {
  const fixtures = new Fixtures()
  let slug: string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const form = await payload.create({
      collection: 'forms',
      data: {
        confirmationMessage: richText('Received.'),
        confirmationType: 'message',
        fields: [
          { blockType: 'text', label: 'Name', name: 'name', required: true },
          {
            blockType: 'country',
            label: 'Country',
            name: 'country',
            required: true,
          },
          { blockType: 'state', label: 'State', name: 'state', required: true },
        ],
        submitButtonLabel: 'Send',
        title: uniqueSlug('address-form'),
      },
      overrideAccess: true,
    })
    fixtures.track('forms', form.id)
    slug = uniqueSlug('address-form-page')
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
    const input = page.getByLabel(label)
    await input.fill(option)
    await page.getByRole('option', { name: option, exact: true }).click()
    await expect(page.getByRole('listbox')).toBeHidden()
  }

  /**
   * Sends the form and answers it here, resolving to what the page sent,
   * field by field.
   */
  const send = async (page: Page) => {
    let body = ''
    await page.route('**/api/form-submissions?*', async (route) => {
      body = route.request().postData() ?? ''
      await route.fulfill({
        body: JSON.stringify({ doc: {} }),
        contentType: 'application/json',
        status: 201,
      })
    })
    await turnstileIssued(page)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect.poll(() => body).not.toBe('')
    const { submissionData } = JSON.parse(body) as {
      submissionData: { field: string; value: string }[]
    }
    return Object.fromEntries(
      submissionData.map(({ field, value }) => [field, value]),
    )
  }

  test('in Spanish, a country reads by its Spanish name and its state is sent as the post reads it', async ({
    page,
  }) => {
    await stubTurnstile(page)
    await page.goto(`/es/${slug}`)
    await page.getByLabel('Name').fill('A Visitor')
    await choose(page, 'Country', 'México')
    await choose(page, 'State', 'Nuevo León')
    expect(await send(page)).toMatchObject({
      country: 'MX',
      state: 'Nuevo León',
    })
  })

  test('a country whose addresses have no state asks for none', async ({
    page,
  }) => {
    await stubTurnstile(page)
    await page.goto(`/en/${slug}`)
    await page.getByLabel('Name').fill('A Visitor')
    await choose(page, 'Country', 'Japan')
    await expect(page.getByLabel('State')).toBeVisible()
    await choose(page, 'Country', 'United Kingdom')
    await expect(page.getByLabel('State')).toHaveCount(0)

    const sent = await send(page)
    expect(sent).toMatchObject({ country: 'GB' })
    expect(sent.state ?? '').toBe('')
  })
})

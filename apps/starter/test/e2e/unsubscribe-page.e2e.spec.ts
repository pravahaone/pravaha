import { expect, test } from './fixtures/test'

/**
 * The unsubscribe page says the reader is unsubscribed only once the
 * request has succeeded: a link with no token changes nothing, and a
 * request that does not reach the site leaves the reader subscribed with
 * the button to try again.
 */
test.describe('the unsubscribe page', () => {
  test('says a link with no token is not complete, and offers no button', async ({
    page,
  }) => {
    await page.goto('/en/newsletter/unsubscribe')
    await expect(page.getByText('This link is not complete')).toBeVisible()
    await expect(page.getByText('You have been unsubscribed')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Unsubscribe' })).toHaveCount(
      0,
    )
  })

  test('says the reader is still subscribed when the request fails, and lets them try again', async ({
    page,
  }) => {
    await page.goto('/en/newsletter/unsubscribe?token=not-a-real-token')
    const leave = page.getByRole('button', { name: 'Unsubscribe' })
    await expect(leave).toBeEnabled()

    // A proxy answering for a site that is down.
    await page.route('**/api/subscribers/unsubscribe', (route) =>
      route.fulfill({ body: '', status: 503 }),
    )
    await leave.click()
    // The status is said twice: once to a screen reader, once on screen.
    await expect(
      page
        .locator('[data-slot="alert-description"]')
        .filter({ hasText: 'you are still subscribed' }),
    ).toBeVisible()
    await expect(page.getByText('You have been unsubscribed')).toHaveCount(0)

    // The endpoint answers alike for every token, so a second press that
    // reaches it is done.
    await page.unroute('**/api/subscribers/unsubscribe')
    await leave.click()
    await expect(page.getByText('You have been unsubscribed')).toBeVisible()
  })
})

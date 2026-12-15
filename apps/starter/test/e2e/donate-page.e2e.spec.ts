import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The donate page is generated, and is for a visitor:
 * the card form takes a visitor's donation with no account, and the other ways
 * to donate, worded by the platform from the site's options, are there for
 * whoever comes.
 */
test.describe('the donate page, for a visitor', () => {
  // The starter's `waysToPay` and `waysToDonate` in `payload.config.ts`.
  test('a visitor reads the ways to donate, and donates with no account', async ({
    page,
  }) => {
    await page.goto('/en/donation/donate')
    await expect(
      page.getByText('Thank you for keeping the lamp lit.'),
    ).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByRole('heading', { name: 'Donate by card or bank account' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Donate $50', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: /^Sign in to donate/ }),
    ).toHaveCount(0)

    const ways = page.locator('[data-ways-to-donate]')
    await expect(ways.locator('[data-way="check"]')).toContainText(
      'Make your check payable to Example Organization.',
    )
    await expect(ways.locator('[data-way="zelle"]')).toContainText(
      'Send by Zelle to giving@example.org.',
    )
    await expect(ways.locator('[data-way="employer-matching"]')).toContainText(
      'We are listed on Benevity.',
    )
    await expect(ways.locator('[data-way="cash"]')).toHaveCount(0)
  })

  test('the same page in Spanish words the same address, untranslated', async ({
    page,
  }) => {
    await page.goto('/es/donation/donate')
    await expect(
      page.locator('[data-ways-to-donate] [data-way="zelle"]'),
    ).toContainText('Envíe por Zelle a giving@example.org.', {
      timeout: 20_000,
    })
  })
})

/**
 * The card form's flow: how often, how much, then donate. A visitor chooses
 * as a member does, and a link may set the choice; a donor who already
 * donates monthly is told so beside monthly alone, and a second monthly
 * donation is named as one.
 */
test.describe('the card form', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('names a visitor’s choice on the button, and takes one a link sets', async ({
    page,
  }) => {
    await page.goto('/en/donation/donate')
    // The button reads the member once the page has hydrated: wait for it
    // before choosing, or a click can land before React listens.
    await expect(
      page.getByRole('button', { name: 'Donate $50', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Monthly', exact: true }).click()
    await page.getByRole('button', { name: '$100', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Donate $100 / month', exact: true }),
    ).toBeVisible()

    await page.goto('/en/donation/donate?amount=10000&frequency=monthly')
    await expect(
      page.getByRole('button', { name: 'Monthly', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 })
    await expect(
      page.getByRole('button', { name: 'Donate $100 / month', exact: true }),
    ).toBeVisible()
  })

  test('lets a donor cover the processing fee, unticked until they tick it', async ({
    page,
  }) => {
    // The starter leaves the plugin's `processingFee` option at Stripe's
    // standard rate: 2.9% and 30 cents, and 0.7% more on a monthly donation.
    await page.goto('/en/donation/donate')
    await expect(
      page.getByRole('button', { name: 'Donate $50', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    const cover = page.getByRole('checkbox', {
      name: 'Add $1.81 to cover the card processing fee, so the whole $50 reaches us',
    })
    await expect(cover).not.toBeChecked()
    // The fee is a card's, and the page says what a bank debit does.
    await expect(page.getByText(/^The fee shown is a card's\./)).toBeVisible()
    await expect(
      page.getByText(/^A card is charged at once; a bank debit/),
    ).toBeVisible()

    await cover.click()
    await expect(
      page.getByRole('button', { name: 'Donate $51.81', exact: true }),
    ).toBeVisible()
    // A monthly donation pays the billing percentage too.
    await page.getByRole('button', { name: 'Monthly', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Donate $52.19 / month', exact: true }),
    ).toBeVisible()

    // A link may ask for the fee covered, ticked from the start.
    await page.goto('/en/donation/donate?amount=5000&cover=1')
    await expect(
      page.getByRole('checkbox', { name: /Add \$1\.81/ }),
    ).toBeChecked({ timeout: 20_000 })
  })

  test('tells a monthly donor of their donation beside monthly alone', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const donor = await auth.createUser()
    const plan = await payload.create({
      collection: 'recurring-donations',
      data: {
        amount: 2000,
        currency: 'usd',
        donor: donor.id,
        interval: 'month',
        processor: 'stripe',
        startedAt: new Date().toISOString(),
        status: 'active',
        processorReference: `sub_give_${Date.now().toString(36)}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('recurring-donations', plan.id)
    await auth.signIn(context, donor)

    await page.goto('/en/donation/donate')
    await expect(
      page.getByRole('button', { name: 'Donate $50', exact: true }),
    ).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('[data-existing-recurring]')).toHaveCount(0)

    await page.getByRole('button', { name: 'Monthly', exact: true }).click()
    await expect(page.locator('[data-existing-recurring]')).toContainText(
      '$20.00 every month',
    )
    await expect(
      page.getByRole('button', {
        name: 'Start a second monthly donation of $50',
        exact: true,
      }),
    ).toBeVisible()
  })
})

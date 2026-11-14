import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * Who reaches the ledger of donations (the donation module's slice).
 * Before it, "staff" read every donation, and staff included a content author.
 * Now a donation is read by its donor and by whoever holds `donation.readDonations` or
 * `donation.manageDonations`, through the REST API a signed-in session reaches and in
 * the admin panel alike. A donation is for a location: the seed's main
 * one here, since the spec names none.
 */
test.describe('the ledger of donations, by who is asking', () => {
  const auth = new AuthFixtures()
  const note = `Internal ${Date.now().toString(36)}`
  let donationId: number | string
  let donorId: number | string

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const donor = await auth.createUser()
    donorId = donor.id
    const donation = await payload.create({
      collection: 'donations',
      data: {
        amount: 2500,
        currency: 'usd',
        donatedAt: new Date().toISOString(),
        donor: donor.id,
        method: 'check',
        note,
        status: 'completed',
      } as never,
      overrideAccess: true,
    })
    donationId = donation.id
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    await payload
      .delete({ collection: 'donations', id: donationId, overrideAccess: true })
      .catch(() => null)
    await auth.cleanup()
  })

  test('a content author, who has the panel and no job here, reads nobody’s donation', async ({
    context,
    page,
  }) => {
    const author = await auth.createUser({ roles: ['content:author'] })
    await auth.signIn(context, author)

    const one = await page.request.get(`/api/donations/${donationId}`)
    expect([403, 404]).toContain(one.status())
    const list = await page.request.get('/api/donations?limit=5')
    expect(list.ok()).toBeTruthy()
    expect((await list.json()).totalDocs).toBe(0)

    // Nor the donor: an author does not find people.
    const person = await page.request.get(`/api/users/${donorId}`)
    expect([403, 404]).toContain(person.status())

    const receipt = await page.request.post(
      `/api/donations/${donationId}/send-receipt`,
    )
    expect(receipt.status()).toBe(403)
    const code = await page.request.get(
      `/api/donation-letters/code?type=donation&id=${donationId}`,
    )
    expect(code.status()).toBe(403)
  })

  test('a donation recorder reads it with its note, from a dashboard that says what the role is for', async ({
    context,
    page,
  }) => {
    const processor = await auth.createUser({
      roles: ['donation:recorder'],
    })
    await auth.signIn(context, processor)

    const one = await page.request.get(`/api/donations/${donationId}?depth=0`)
    expect(one.ok()).toBeTruthy()
    expect((await one.json()).note).toBe(note)

    // Whose donation it is: a donation recorder finds people (`profile.find`), so
    // the donor is a name, an email and a phone, and no more of their record.
    const person = await page.request.get(`/api/users/${donorId}?depth=0`)
    expect(person.ok()).toBeTruthy()
    const donor = (await person.json()) as Record<string, unknown>
    expect(donor.email).toBeTruthy()
    expect(donor.publicId).toBeUndefined()
    expect(donor.timezone).toBeUndefined()
    const byHidden = await page.request.get(
      '/api/users?where[timezone][equals]=America%2FChicago',
    )
    expect(byHidden.ok()).toBeFalsy()

    await page.goto(panel())
    const card = page.locator(
      '[data-role-dashboard] [data-role="donation:recorder"]',
    )
    await expect(card).toContainText('Donation recorder')
    await expect(card).toContainText('Enters, corrects and removes donations')

    await page.goto(panel(`/collections/donations/${donationId}`))
    await expect(page.locator('#field-note')).toHaveValue(note)

    // The donation is for a location; nothing said which, so the main one.
    const donation = (await one.json()) as { location?: unknown }
    expect(donation.location).toBeTruthy()

    // The legal entities a letter prints are not theirs to keep.
    const entity = await page.request.post('/api/legal-entities', {
      data: { legalName: 'Not theirs' },
    })
    expect(entity.status()).toBe(403)
  })

  test('a donor sees a donation a fund receipted among their donations, with who gives the tax receipt and no receipt of ours', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const donor = await auth.createUser()
    const grant = await payload.create({
      collection: 'donations',
      data: {
        amount: 120000,
        currency: 'usd',
        donatedAt: new Date().toISOString(),
        donor: donor.id,
        method: 'bank-transfer',
        receiptedBy: 'donor-advised-fund',
        receiptedByName: 'A Charitable Fund',
        status: 'completed',
      } as never,
      overrideAccess: true,
    })
    const own = await payload.create({
      collection: 'donations',
      data: {
        amount: 2500,
        currency: 'usd',
        donatedAt: new Date().toISOString(),
        donor: donor.id,
        method: 'check',
        status: 'completed',
      } as never,
      overrideAccess: true,
    })
    try {
      await auth.signIn(context, donor)
      await page.goto('/en/account/donations')
      const rows = page.getByRole('listitem')
      const fundRow = rows.filter({ hasText: '$1,200.00' })
      await expect(fundRow).toContainText(
        'Tax receipt from A Charitable Fund',
        { timeout: 20_000 },
      )
      await expect(
        fundRow.getByRole('button', { name: 'Download receipt' }),
      ).toHaveCount(0)
      await expect(
        rows
          .filter({ hasText: '$25.00' })
          .getByRole('button', { name: 'Download receipt' }),
      ).toBeVisible()
      // What they donated this year counts both.
      await expect(page.getByText('Total: $1,225.00')).toBeVisible()

      const code = await page.request.get(
        `/api/donation-letters/code?type=donation&id=${grant.id}`,
      )
      expect(code.status()).toBe(422)
    } finally {
      for (const id of [grant.id, own.id]) {
        await payload
          .delete({ collection: 'donations', id, overrideAccess: true })
          .catch(() => null)
      }
    }
  })
})

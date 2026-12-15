import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * The payments inbox's screen: its list
 * is Payload's, a bank's export is read from the list's menu, and each
 * row's Allocate panel says who the payer is, lets a person choose the
 * member, allocate the payment and remember the payer, so the next payment
 * from them is matched by itself; or set it aside and take it up again.
 * The rules (who may, all or nothing, the targets) are the payment
 * module's integration tests.
 */
test.describe('the payments inbox', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  // Letters only: the bank's description ends in a reference of digits.
  const token = Date.now()
    .toString(36)
    .replace(/\d/g, (digit) => 'abcdefghij'[Number(digit)]!)
    .toUpperCase()
  const payer = `INBOX PAYER ${token}`
  const memberName = `Inbox Member ${token}`
  let memberId: number | string
  let reference = Number(Date.now().toString().slice(-10))
  // The bank's export with one Zelle credit from the payer, each read with a
  // reference no earlier run used. An odd amount: a payer nobody knows is
  // offered whatever open due the amount fits, and another spec's
  // registration may owe a round one.
  const getExport = () =>
    [
      'Direction,Posted,Description,Amount,Type,Balance,Slip',
      `CREDIT,10/01/2026,"Zelle payment from ${payer} ${(reference += 1)}",25.37,P2P_CREDIT,100.00,,`,
    ].join('\n')

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    const tracked = async (
      collection: 'donations' | 'incoming-payments' | 'payer-pairings',
      where: Record<string, unknown>,
    ) => {
      const { docs } = await payload.find({
        collection,
        depth: 0,
        overrideAccess: true,
        where: where as never,
      })
      for (const doc of docs) fixtures.track(collection, doc.id)
    }
    await tracked('incoming-payments', { payerLabel: { equals: payer } })
    if (memberId !== undefined) {
      await tracked('donations', { donor: { equals: memberId } })
      await tracked('payer-pairings', { member: { equals: memberId } })
    }
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('reads an export from its menu, allocates a payment to the member a person chose, and matches the next by itself', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const member = await auth.createUser()
    memberId = member.id
    await payload.update({
      collection: 'users',
      data: { name: memberName } as never,
      id: member.id,
      overrideAccess: true,
    })
    await auth.signIn(context, await auth.createAdmin())

    const readExport = async () => {
      await page.goto(panel('/collections/incoming-payments'))
      // The list may hydrate after the first click; the menu is opened
      // until its entry shows.
      const entry = page.getByRole('menuitem', { name: 'Read a bank export' })
      await expect(async () => {
        if (!(await entry.isVisible())) await page.locator('#list-menu').click()
        await expect(entry).toBeVisible({ timeout: 2000 })
      }).toPass({ timeout: 20_000 })
      await entry.click()
      await page
        .getByLabel('The export, as the bank gives it (CSV)')
        .setInputFiles({
          buffer: Buffer.from(getExport()),
          mimeType: 'text/csv',
          name: 'export.csv',
        })
      await page.getByRole('button', { name: 'Read the export' }).click()
      await expect(
        page.getByText(
          '1 new, 0 already in the inbox, 0 other rows passed over, 0 rows not read.',
        ),
      ).toBeVisible()
    }
    const newestRow = async () => {
      const { docs } = await payload.find({
        collection: 'incoming-payments',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        sort: '-createdAt',
        where: { payerLabel: { equals: payer } },
      })
      return docs[0]!
    }

    // The first payment: nobody knows the payer, so a person chooses them.
    await readExport()
    const first = await newestRow()
    await page.goto(panel(`/collections/incoming-payments/${first.id}`))
    await expect(
      page.getByText('The inbox does not know who the payer is.'),
    ).toBeVisible()
    // The drawer lists users ten a page, newest first, so the member is
    // searched for by name, as a person would. The button is pressed until
    // the drawer opens, since a press before hydration is dropped.
    const people = page.getByRole('heading', { name: 'Users' })
    await expect(async () => {
      if (!(await people.isVisible())) {
        await page.getByRole('button', { name: 'Choose the member' }).click()
      }
      await expect(people).toBeVisible({ timeout: 2000 })
    }).toPass({ timeout: 20_000 })
    await page.locator('#search-filter-input').fill(memberName)
    const memberRow = page.getByRole('button', { name: memberName })
    await memberRow.click()
    await expect(
      page.getByText(`Offered for ${memberName}, whom you chose.`),
    ).toBeVisible()
    await page.getByText('A new donation', { exact: true }).click()
    await expect(page.getByText('$25.37 of $25.37 allocated')).toBeVisible()
    await page.getByText(`Remember this payer as ${memberName}`).click()
    await page.getByRole('button', { name: 'Confirm the allocation' }).click()
    await expect(page.getByText('Allocated.').first()).toBeVisible()

    const allocated = await payload.findByID({
      collection: 'incoming-payments',
      depth: 0,
      id: first.id,
      overrideAccess: true,
    })
    expect(allocated.status).toBe('allocated')
    expect(allocated.allocations).toMatchObject([
      { amount: 2537, collection: 'donations', kind: 'create' },
    ])
    const donation = await payload.findByID({
      collection: 'donations',
      depth: 0,
      id: allocated.allocations![0]!.doc,
      overrideAccess: true,
    })
    expect(donation).toMatchObject({ amount: 2537, donor: member.id })

    // The next payment from the same payer is theirs by itself; this one
    // is set aside, and taken up again.
    await readExport()
    const second = await newestRow()
    expect(second.id).not.toBe(first.id)
    expect(second.status).toBe('suggested')
    await page.goto(panel(`/collections/incoming-payments/${second.id}`))
    await expect(
      page.getByText(`The payer is remembered as ${memberName}.`),
    ).toBeVisible()
    await expect(
      page.getByText('A new donation', { exact: true }),
    ).toBeVisible()
    await page
      .getByLabel(/^Why: a transfer between the organization’s own accounts/)
      .fill('Sent twice by mistake; returned.')
    await page.getByRole('button', { name: 'Set aside' }).click()
    await expect(page.getByText('Set aside.').first()).toBeVisible()
    await page.getByRole('button', { name: 'Take it up again' }).click()
    await expect(page.getByText('Taken up again.').first()).toBeVisible()
    expect(
      (
        await payload.findByID({
          collection: 'incoming-payments',
          depth: 0,
          id: second.id,
          overrideAccess: true,
        })
      ).status,
    ).not.toBe('ignored')
  })
})

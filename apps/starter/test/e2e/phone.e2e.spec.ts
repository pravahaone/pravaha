import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { smsSink } from './fixtures/sms'
import { expect, test } from './fixtures/test'

/**
 * Phone-number verification by SMS one-time code, end to end.
 *
 * Everything here goes through the real endpoints with a real session and
 * a real code read back out of the SMS sink. What it proves, in order:
 * a member cannot mark their own number verified or primary by PATCH; the
 * request/verify pair does mark it, and the first verified number becomes
 * primary and lands on Better Auth's `users.phoneNumber`; changing a
 * verified number by PATCH strips its verification (the row-id swap); a
 * second profile may type a number, but once one profile has verified it no
 * other gets a code or can verify it; and the SMS 2FA channel is accepted
 * only once a verified primary exists.
 *
 * Numbers are from the US test range (555-01xx), so no real handset is hit
 * even by a misconfigured provider. The range is a hundred numbers and a
 * draw must be free of every profile, so it is checked, not trusted:
 * against what this run has already drawn (its accounts live until
 * `afterAll`) and against the database (a run that died leaves its accounts
 * behind).
 */
const drawnThisRun = new Set<string>()
const freshNumber = async (): Promise<string> => {
  const payload = await getPayloadClient()
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const suffix = String(Math.floor(Math.random() * 100)).padStart(2, '0')
    const number = `+1312555${'01'}${suffix}`
    if (drawnThisRun.has(number)) continue
    const held = await payload.count({
      collection: 'users',
      overrideAccess: true,
      where: { 'phones.number': { equals: number } },
    })
    if (held.totalDocs > 0) continue
    drawnThisRun.add(number)
    return number
  }
  throw new Error(
    'phone.e2e: every number of the 555-01xx test range is held by an account; clear the leftovers of earlier runs.',
  )
}

const auth = new AuthFixtures()

test.describe('phone verification', () => {
  test.beforeAll(() => {
    test.skip(
      !smsSink.enabled(),
      '⚠️ SMS_PROVIDER is not "sink" - set SMS_PROVIDER=sink and restart the dev server. A skip is not a pass.',
    )
  })

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a member cannot self-verify, can verify by code, and the first verified number becomes primary', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const number = await freshNumber()

    // 1. Add the number claiming verified AND primary. Neither survives.
    const added = await context.request.patch(`/api/users/${user.id}`, {
      data: { phones: [{ number, isPrimary: true, verified: true }] },
    })
    expect(added.ok(), await added.text()).toBe(true)
    const addedRows = ((await added.json()) as { doc: { phones: Row[] } }).doc
      .phones
    expect(addedRows).toHaveLength(1)
    expect(addedRows[0]).toMatchObject({
      number,
      verified: false,
      isPrimary: false,
    })

    // 2. Request a code, read it from the sink, verify.
    const requested = await context.request.post(
      '/api/users/request-phone-verification',
      { data: { number } },
    )
    expect(requested.ok(), await requested.text()).toBe(true)

    const sms = await smsSink.waitFor(number)
    const code = smsSink.code(sms)

    const wrong = await context.request.post('/api/users/verify-phone', {
      data: { number, code: code === '000000' ? '111111' : '000000' },
    })
    expect(wrong.status()).toBe(400)

    const verified = await context.request.post('/api/users/verify-phone', {
      data: { number, code },
    })
    expect(verified.ok(), await verified.text()).toBe(true)
    expect(await verified.json()).toMatchObject({
      ok: true,
      becamePrimary: true,
    })

    // 3. The row is verified and primary, and Better Auth's mirror agrees.
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(stored.phones?.[0]).toMatchObject({
      number,
      verified: true,
      isPrimary: true,
    })
    expect(stored.phones?.[0]?.verifiedAt).toBeTruthy()
    expect(stored.phoneNumber).toBe(number)
    expect(stored.phoneNumberVerified).toBe(true)

    // 4. The SMS 2FA channel is now accepted...
    const memberView = await context.request.get(
      `/api/users/${user.id}?depth=0`,
    )
    const memberDoc = (await memberView.json()) as {
      phoneNumber?: string | null
      phones?: Row[]
    }
    // The member's OWN read shows the verified flag - it has no read
    // restriction, only an update one.
    expect(memberDoc.phones?.[0]).toMatchObject({
      number,
      verified: true,
      isPrimary: true,
    })

    const channel = await context.request.patch(`/api/users/${user.id}`, {
      data: { twoFactorOtpChannel: 'sms' },
    })
    expect(channel.ok(), await channel.text()).toBe(true)

    // 5. ...and the row-id swap does not carry verification to a new number:
    //    PATCH the verified row's id with a different number.
    const rowId = stored.phones?.[0]?.id
    // One draw, then compare: drawing again in the else branch can land on
    // `number` itself, and an unchanged number keeps its verification.
    const drawn = await freshNumber()
    const swapped = drawn === number ? '+13125550199' : drawn
    const swap = await context.request.patch(`/api/users/${user.id}`, {
      data: {
        phones: [
          { id: rowId, number: swapped, verified: true, isPrimary: true },
        ],
      },
    })
    expect(swap.ok(), await swap.text()).toBe(true)

    const afterSwap = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })
    expect(afterSwap.phones?.[0]).toMatchObject({
      number: swapped,
      verified: false,
      isPrimary: false,
    })
    // The mirror and the channel follow: no verified primary, no
    // phoneNumber, and the 2FA channel falls back to email.
    expect(afterSwap.phoneNumber ?? null).toBeNull()
    expect(afterSwap.phoneNumberVerified).toBe(false)
    expect(afterSwap.twoFactorOtpChannel).toBe('email')
  })

  test('a number verified on one profile gets no code on a second that typed it, and SMS 2FA needs a verified primary', async ({
    browser,
  }) => {
    const first = await auth.createUser()
    const second = await auth.createUser()
    const number = await freshNumber()

    const firstContext = await browser.newContext()
    await auth.signIn(firstContext, first)
    const added = await firstContext.request.patch(`/api/users/${first.id}`, {
      data: { phones: [{ number }] },
    })
    expect(added.ok(), await added.text()).toBe(true)

    const secondContext = await browser.newContext()
    await auth.signIn(secondContext, second)

    // Unverified, the number claims nothing: the second profile may type it.
    const copy = await secondContext.request.patch(`/api/users/${second.id}`, {
      data: { phones: [{ number }] },
    })
    expect(copy.ok(), await copy.text()).toBe(true)

    // The first profile verifies it.
    const requested = await firstContext.request.post(
      '/api/users/request-phone-verification',
      { data: { number } },
    )
    expect(requested.ok(), await requested.text()).toBe(true)
    const sms = await smsSink.waitFor(number)
    const verified = await firstContext.request.post(
      '/api/users/verify-phone',
      {
        data: { number, code: smsSink.code(sms) },
      },
    )
    expect(verified.ok(), await verified.text()).toBe(true)
    await firstContext.close()

    // The second profile's request answers as any does, and no code is sent.
    const asked = await secondContext.request.post(
      '/api/users/request-phone-verification',
      { data: { number } },
    )
    expect(asked.ok(), await asked.text()).toBe(true)
    expect(smsSink.latestFor(number)?.file).toBe(sms.file)

    // Nor can it verify the number: it has no code, and the first one is spent.
    const stolen = await secondContext.request.post('/api/users/verify-phone', {
      data: { number, code: smsSink.code(sms) },
    })
    expect(stolen.ok()).toBe(false)
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: second.id,
      overrideAccess: true,
    })
    expect(stored.phones?.[0]).toMatchObject({ number, verified: false })

    // No verified primary => SMS is refused by the field's own validate.
    const channel = await secondContext.request.patch(
      `/api/users/${second.id}`,
      { data: { twoFactorOtpChannel: 'sms' } },
    )
    expect(channel.status()).toBe(400)

    await secondContext.close()
  })
})

type Row = {
  id?: string
  isPrimary?: boolean | null
  number: string
  verified?: boolean | null
}

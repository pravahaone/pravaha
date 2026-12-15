import { AuthFixtures, freshEmail } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Closure, erasure, the staff record layer and memorialization. Each claim is
 * about data that must not be reachable or about a legal obligation: a false
 * pass here is a closed account that still authenticates, one member's family
 * ties shown to another, or an Article 17 erasure that kept what it promised
 * to remove.
 *
 * Closure is a soft delete, an `update` setting `deletedAt`. `payload.delete`
 * always removes the row (its `trash` argument only filters what it sees), so
 * a closure spec built on it would pass because the row is gone;
 * `AuthFixtures.close` does it the right way.
 *
 * Not covered: the Google, passkey, magic-link and email OTP refusals for
 * closed and memorialized accounts (the guard is on session creation and the
 * password path exercises it, which is an argument, not a proof), and the
 * recovery window, which needs the server started with another
 * `ACCOUNT_RECOVERY_WINDOW_DAYS`.
 */

/**
 * Assert a 200 and, on failure, report what the server said: a bare status
 * assertion shows only the code, and Payload puts the reason in the body.
 */
const expectOk = async (
  response: { status: () => number; text: () => Promise<string> },
  label: string,
) => {
  if (response.status() !== 200) {
    const body = await response.text()
    throw new Error(
      `${label}: expected 200, got ${response.status()}.\nServer said: ${body.slice(0, 800)}`,
    )
  }
}

/*
  One fixture for the whole file, so `signInAs` reuses each role's session
  across every block and the file stays under the `/sign-in/email` rate
  limit. Cleanup therefore runs once, after the last test.
*/
const auth = new AuthFixtures()

test.afterAll(async () => {
  await auth.cleanup()
})

test.describe('closure and erasure', () => {
  test('closing an account is a SOFT delete: the row survives', async () => {
    const payload = await getPayloadClient()
    const user = await auth.createUser()

    await auth.close(user.id)

    // `trash: true` is needed to see it: Payload leaves trashed rows out by
    // default, the mechanism the sign-in block relies on, seen from here.
    const closed = await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      trash: true,
    })

    expect(closed.deletedAt, 'closure must set deletedAt').toBeTruthy()
    expect(
      closed.email,
      'a closure must NOT scrub the address: that is erasure, and closure is recoverable',
    ).toBe(user.email)

    // And the default view cannot see it, which is what makes closure effective.
    const visible = await payload.find({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: user.email } },
    })

    expect(visible.totalDocs, 'a closed row must be invisible by default').toBe(
      0,
    )
  })

  test('⚠️ a CLOSED account cannot sign in', async ({ request }) => {
    /*
      The block rests on two libraries: Payload reads with `trash: false` by
      default and the Better Auth adapter passes no `trash`, so a closed row is
      invisible to sign-in. Either could change that in a patch release.
    */
    const user = await auth.createUser()

    // The positive control: without sign-in working first, a refusal after
    // closure would pass for any reason (a wrong password, an unverified
    // address, a broken route).
    const before = await auth.attemptSignIn(request, user)
    expect(
      before.ok,
      'sign-in must work BEFORE closure, or this proves nothing',
    ).toBe(true)

    await auth.close(user.id)

    const after = await auth.attemptSignIn(request, user)
    expect(
      after.ok,
      '⚠️ A CLOSED ACCOUNT STILL AUTHENTICATES. The trash: true inference has broken',
    ).toBe(false)
  })

  test('erasure scrubs to the NON-identifying tombstone', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const subject = await auth.createUser()

    /*
      Both name parts first. A signup fixture has `name` only, and with both
      parts empty the name hook returns early, so a hook that took erase's
      `null` for "not given" and recomposed `name` from the stored parts would
      go unseen.
    */
    await payload.update({
      collection: 'users',
      id: subject.id,
      data: { givenName: 'Erasable', familyName: 'Person' },
      overrideAccess: true,
    })

    await auth.signInAsAdmin(context)

    const response = await context.request.post(
      `/api/users/${subject.id}/erase`,
    )
    await expectOk(response, 'erase')

    const erased = await payload.findByID({
      collection: 'users',
      id: subject.id,
      overrideAccess: true,
      trash: true,
    })

    /*
      The non-identifying tombstone. A closure or reclaim keeps the original
      address legible for staff (profile's `buildReclaimTombstone`); erasure must
      not (`buildErasureTombstone`), since the address is the personal data the
      erasure removes. The exact shape keeps one from standing in for the
      other.
    */
    expect(erased.email).toBe(`deleted-${subject.id}@deleted.invalid`)
    expect(erased.email).not.toContain(subject.email.split('@')[0])

    // The name stays the tombstone; see the set-up above.
    expect(
      erased.name,
      '⚠️ ERASURE LEAK: name was recomposed from the parts being erased',
    ).toBe('Erased user')
    expect(erased.givenName ?? null).toBeNull()
    expect(erased.familyName ?? null).toBeNull()

    // Every contact array on the profile is asserted by name; one added to
    // the profile belongs in this list.
    expect(erased.emails ?? []).toEqual([])
    expect(erased.addresses ?? []).toEqual([])
    expect(erased.phones ?? []).toEqual([])
    expect(
      erased.erasedAt,
      'erasedAt is the evidence the request was honored',
    ).toBeTruthy()
    expect(
      erased.grants ?? [],
      'an erased profile must hold no role',
    ).toHaveLength(0)
  })

  test('⚠️ erasure writes a suppression BEFORE it scrubs', async ({
    context,
  }) => {
    /*
      The suppression takes the address before the scrub replaces it. Taken
      after, erasure still succeeds but suppresses the tombstone, and the
      person keeps getting mail at the address they asked to be forgotten. A
      suppression on the original address is the one outside sign of the
      right order.
    */
    const payload = await getPayloadClient()
    const subject = await auth.createUser()
    await auth.signInAsAdmin(context)
    await context.request.post(`/api/users/${subject.id}/erase`)

    const suppressions = await payload.find({
      collection: 'suppressions',
      overrideAccess: true,
      where: { email: { equals: subject.email } },
    })

    expect(
      suppressions.totalDocs,
      '⚠️ no suppression on the ORIGINAL address: the scrub may now run first',
    ).toBe(1)
    expect(suppressions.docs[0]?.reason).toBe('erased')
  })

  test('erasure clears credentials: accounts, sessions and passkeys', async ({
    context,
    request,
  }) => {
    // Password hashes, session tokens and passkey material live in their own
    // collections, which scrubbing the user row does not touch.
    const payload = await getPayloadClient()
    const subject = await auth.createUser()

    // Give the subject a live session, so there is something real to clear.
    const signedIn = await auth.attemptSignIn(request, subject)
    expect(signedIn.ok).toBe(true)

    await auth.signInAsAdmin(context)
    await expectOk(
      await context.request.post(`/api/users/${subject.id}/erase`),
      'erase',
    )

    for (const collection of ['accounts', 'sessions', 'passkeys'] as const) {
      const rows = await payload.find({
        collection,
        overrideAccess: true,
        where: { user: { equals: subject.id } },
      })

      expect(rows.totalDocs, `${collection} must be empty after erasure`).toBe(
        0,
      )
    }
  })

  test('erase is idempotent', async ({ context }) => {
    // A second call answers `alreadyErased`, not an error: the caller is
    // usually staff unsure whether the first click registered.
    const subject = await auth.createUser()
    await auth.signInAsAdmin(context)

    const first = await context.request.post(`/api/users/${subject.id}/erase`)
    await expectOk(first, 'first erase')

    const second = await context.request.post(`/api/users/${subject.id}/erase`)
    expect(second.status()).toBe(200)
    expect(await second.json()).toMatchObject({ alreadyErased: true })
  })

  test('⚠️ nobody but the superuser can erase', async ({ context }) => {
    // Erasure is irreversible, destroys records other staff rely on and is
    // often asked for under pressure, so it sits behind the narrowest role.
    const subject = await auth.createUser()

    // The role nearest to it: even whoever answers for the register of
    // people does not erase. `profile.eraseUsers` is bundled by no role.
    await auth.signInAs(context, 'profile:administrator')

    const response = await context.request.post(
      `/api/users/${subject.id}/erase`,
    )

    expect(
      response.status(),
      'the people administrator must not be able to erase',
    ).toBe(403)
  })

  test('⚠️ a SUPPRESSION does not block signup', async () => {
    /*
      Suppression governs mail, not identity: as an identity check it would
      bar someone erased once from ever holding an account at their own
      address. Asserted positively, since the failure is a quiet refusal that
      looks like a safety feature.
    */
    const payload = await getPayloadClient()

    // The address is chosen before the suppression: `createUser()` without
    // one mints a new address, and the spec would pass without testing it.
    const address = freshEmail()

    await payload.create({
      collection: 'suppressions',
      data: { email: address, reason: 'manual' },
      overrideAccess: true,
    })

    const created = await auth.createUser({ email: address })

    expect(
      created.email,
      'a suppressed address must still be able to hold an account',
    ).toBe(address)
  })
})

test.describe('the staff record layer', () => {
  test('⚠️ relationships are INVISIBLE to the member', async ({ context }) => {
    /*
      Relationships are a staff record, and the relative never consented to
      appearing in the member's profile: a failure here discloses one person's
      existence and family ties to another. `/api/users/me` is what the
      browser reaches with nothing but the member's own session.
    */
    const payload = await getPayloadClient()
    const member = await auth.createUser()
    const relative = await auth.createUser()

    await payload.update({
      collection: 'users',
      id: member.id,
      data: {
        // The type is incidental: the test needs a stored row.
        relationships: [{ relatedUser: relative.id, type: 'relatedTo' }],
      } as never,
      overrideAccess: true,
    })

    // The row exists before it is shown hidden: an empty list is also what a
    // failed write looks like.
    const stored = await payload.findByID({
      collection: 'users',
      id: member.id,
      depth: 0,
      overrideAccess: true,
    })

    expect(
      stored.relationships ?? [],
      'setup failed: no relationship was stored, so hiding it proves nothing',
    ).toHaveLength(1)

    await auth.signIn(context, member)

    const response = await context.request.get('/api/users/me')
    expect(response.status()).toBe(200)

    const raw = await response.text()
    const body = JSON.parse(raw) as { user?: Record<string, unknown> }

    // The response is the member's own, so what follows is about this profile.
    expect(body.user?.email).toBe(member.email)

    /*
      Asserted on content, not on the key: an empty array discloses nothing.
      The relative's id or address must never appear, and searching the whole
      body also catches a relationship surfacing under another key.
    */
    expect(
      raw,
      `⚠️ DISCLOSURE: the related user's address appears in the member's own /me`,
    ).not.toContain(relative.email)

    expect(
      JSON.stringify(body.user?.relationships ?? []),
      '⚠️ DISCLOSURE: the member can read the staff relationship layer',
    ).not.toContain(String(relative.id))
  })

  test('⚠️ the journal cannot be edited or deleted, by ANYONE, admin included', async ({
    context,
  }) => {
    /*
      The journal's update and delete access is `nobody`: no role, the
      superuser included, may rewrite the trail. Tested as the superuser,
      since the claim is about the most privileged caller.
    */
    const payload = await getPayloadClient()
    const subject = await auth.createUser()
    await auth.signInAsAdmin(context)

    // Memorializing writes a journal entry, so this uses the real producer rather
    // than a hand-inserted row that might not resemble one.
    await context.request.post(`/api/users/${subject.id}/memorialize`)

    const entries = await payload.find({
      collection: 'user-journal',
      overrideAccess: true,
      where: { user: { equals: subject.id } },
    })

    expect(
      entries.totalDocs,
      'memorializing must journal: without an entry this spec tests nothing',
    ).toBeGreaterThan(0)

    const id = entries.docs[0]!.id

    const patched = await context.request.patch(`/api/user-journal/${id}`, {
      data: { detail: 'rewritten by an admin' },
    })
    expect(
      patched.ok(),
      'an admin must NOT be able to rewrite a journal entry',
    ).toBe(false)

    const deleted = await context.request.delete(`/api/user-journal/${id}`)
    expect(
      deleted.ok(),
      'an admin must NOT be able to delete a journal entry',
    ).toBe(false)

    // And the entry is still there, unchanged: a refused write that nonetheless
    // mutated something would be worse than an allowed one.
    const after = await payload.findByID({
      collection: 'user-journal',
      id,
      overrideAccess: true,
    })
    expect(after.detail).not.toBe('rewritten by an admin')
  })

  test('⚠️ note authorship cannot be forged', async ({ context }) => {
    // A note is visible to its subject by default, so a forged `createdBy`
    // puts words in a named colleague's mouth where the member can read them.
    const subject = await auth.createUser()
    const otherStaff = await auth.createUser({
      roles: ['profile:registrar'],
    })
    const writer = await auth.signInAs(context, 'profile:registrar')

    const response = await context.request.post('/api/user-notes', {
      data: {
        // the forgery attempt
        createdBy: { relationTo: 'users', value: otherStaff.id },
        body: 'attributed to whoever the server decides',
        user: subject.id,
      },
    })

    expect(response.ok()).toBe(true)

    const body = (await response.json()) as {
      doc?: { createdBy?: { value?: unknown } | null }
    }
    const value = body.doc?.createdBy?.value
    const author =
      typeof value === 'object' ? (value as { id?: unknown })?.id : value

    expect(
      String(author),
      '⚠️ FORGERY: the supplied author was honored instead of the signed-in user',
    ).toBe(String(writer.id))
  })
})

test.describe('an account created for someone', () => {
  const address = () =>
    `Made.For-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@E2E.invalid`

  test('the registrar, who looks people up all day, does not create one', async ({
    context,
  }) => {
    await auth.signInAs(context, 'profile:registrar')
    const response = await context.request.post('/api/users', {
      data: { email: address(), givenName: 'Not', familyName: 'Made' },
    })
    expect(response.status()).toBe(403)
  })

  test('the people administrator does: unverified, in the stored form, with a handle, and no second one for an address somebody holds', async ({
    context,
  }) => {
    await auth.signInAs(context, 'profile:administrator')
    const email = address()
    const response = await context.request.post('/api/users', {
      data: {
        email,
        emailVerified: true,
        familyName: 'Donor',
        givenName: 'New',
        grants: [{ role: 'core:superuser' }],
      },
    })
    expect(response.status()).toBe(201)
    const made = ((await response.json()) as { doc: { id: number | string } })
      .doc

    const payload = await getPayloadClient()
    try {
      const stored = (await payload.findByID({
        collection: 'users',
        id: made.id,
        depth: 0,
        overrideAccess: true,
      })) as unknown as Record<string, unknown>
      expect(stored.email).toBe(email.toLowerCase())
      expect(stored.emailVerified).toBeFalsy()
      expect(stored.name).toBe('New Donor')
      expect(stored.grants ?? []).toEqual([])

      const again = await context.request.post('/api/users', {
        data: { email: email.toLowerCase(), givenName: 'Again' },
      })
      expect(again.ok()).toBeFalsy()
    } finally {
      await payload
        .delete({ collection: 'users', id: made.id, overrideAccess: true })
        .catch(() => null)
    }
  })
})

test.describe('memorialization', () => {
  test('⚠️ a MEMORIALIZED account cannot sign in', async ({
    context,
    request,
  }) => {
    // The guard sits on session creation (`blockMemorializedSignIn`), so one
    // check covers every way in; this exercises the password path only.
    const subject = await auth.createUser()

    const before = await auth.attemptSignIn(request, subject)
    expect(before.ok, 'sign-in must work BEFORE memorializing').toBe(true)

    await auth.signInAsAdmin(context)
    await expectOk(
      await context.request.post(`/api/users/${subject.id}/memorialize`),
      'memorialize',
    )

    const after = await auth.attemptSignIn(request, subject)
    expect(after.ok, '⚠️ a memorialized account still authenticates').toBe(
      false,
    )
  })

  test('memorializing stops mail TWO independent ways', async ({ context }) => {
    /*
      Two independent stops, both asserted: subscriptions set to
      `unsubscribed`, and a `manual` suppression. Either alone is a single
      point of failure whose cost is a renewal notice to a bereaved family,
      and dropping one would leave the other passing.
    */
    const payload = await getPayloadClient()
    const subject = await auth.createUser()
    // A subscriber row of the account's, for the first brace to stop.
    const tag = await payload.create({
      collection: 'tags',
      data: {
        newsletter: { frequency: 'immediate', subscribable: true },
        slug: `memorial-${subject.id}`,
        title: 'Memorial letter',
      },
      overrideAccess: true,
    })
    const row = await payload.create({
      collection: 'subscribers',
      data: {
        account: String(subject.id),
        email: subject.email,
        subscriptions: [{ status: 'subscribed', tag: tag.id }],
      },
      overrideAccess: true,
    })
    try {
      await auth.signInAsAdmin(context)
      await context.request.post(`/api/users/${subject.id}/memorialize`)

      const suppressions = await payload.find({
        collection: 'suppressions',
        overrideAccess: true,
        where: { email: { equals: subject.email } },
      })

      expect(
        suppressions.totalDocs,
        'a manual suppression is the second brace',
      ).toBe(1)
      expect(suppressions.docs[0]?.reason).toBe('manual')

      const record = await payload.findByID({
        collection: 'users',
        id: subject.id,
        overrideAccess: true,
        trash: true,
      })

      expect(record.memorializedAt).toBeTruthy()

      const stopped = await payload.findByID({
        collection: 'subscribers',
        id: row.id,
        overrideAccess: true,
      })
      expect(
        stopped.subscriptions?.map((subscription) => subscription.status),
        'every subscription must be unsubscribed: the first brace',
      ).toEqual(['unsubscribed'])
    } finally {
      await payload.delete({
        collection: 'subscribers',
        id: row.id,
        overrideAccess: true,
      })
      await payload.delete({
        collection: 'tags',
        id: tag.id,
        overrideAccess: true,
      })
    }
  })

  test('memorialize is idempotent, and nobody but the superuser can do it', async ({
    baseURL,
    context,
  }) => {
    const subject = await auth.createUser()

    await auth.signInAs(context, 'profile:administrator')
    const refused = await context.request.post(
      `/api/users/${subject.id}/memorialize`,
    )
    expect(
      refused.status(),
      'the people administrator must not be able to memorialize',
    ).toBe(403)

    // A second context, not a second sign-in: with both sessions' cookies in
    // one context, cookie precedence would decide who acted.
    const adminContext = await context.browser()!.newContext({ baseURL })
    await auth.signInAsAdmin(adminContext)

    const first = await adminContext.request.post(
      `/api/users/${subject.id}/memorialize`,
    )
    expect(first.status()).toBe(200)

    const second = await adminContext.request.post(
      `/api/users/${subject.id}/memorialize`,
    )
    expect(second.status()).toBe(200)
    expect(await second.json()).toMatchObject({ alreadyMemorialized: true })

    await adminContext.close()
  })
})

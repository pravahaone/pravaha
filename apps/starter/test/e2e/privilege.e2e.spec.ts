import { AuthFixtures, freshEmail } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The auth adapter's `firstUserAdmin` guard is off, and the adapter warns at
 * boot that the site is then responsible for privilege escalation through
 * Payload's own REST API. `@pravahaone/payload-profile` discharges that in two places
 * (`Users.access.create` and the `grants` field's access); these tests are
 * what make the decision a checked one rather than a comment. The last two
 * hold that only a superuser assigns roles, and that not even a superuser
 * grants the superuser's from a request.
 */
test.describe('privilege escalation through the Users REST API', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('an anonymous caller cannot create a user, with or without grants', async ({
    request,
  }) => {
    const email = freshEmail()
    const response = await request.post('/api/users', {
      data: {
        email,
        grants: [{ role: 'core:superuser' }],
        password: 'anything-goes-1',
      },
      failOnStatusCode: false,
    })

    expect(response.ok(), 'POST /api/users must be refused anonymously').toBe(
      false,
    )

    const payload = await getPayloadClient()
    const found = await payload.find({
      collection: 'users',
      limit: 1,
      overrideAccess: true,
      where: { email: { equals: email } },
    })
    expect(found.totalDocs, 'no user may be created by the refused call').toBe(
      0,
    )
  })

  test('a signed-in member cannot create a user through the REST API', async ({
    context,
  }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)

    const email = freshEmail()
    const response = await context.request.post('/api/users', {
      data: { email, password: 'anything-goes-1' },
      failOnStatusCode: false,
    })

    expect(response.ok(), 'a member must not create users').toBe(false)
  })

  test('a member cannot grant themselves a role', async ({ context }) => {
    const member = await auth.createUser()
    await auth.signIn(context, member)

    const response = await context.request.patch(`/api/users/${member.id}`, {
      data: {
        grants: [{ role: 'core:superuser' }, { role: 'content:author' }],
      },
      failOnStatusCode: false,
    })

    // Payload drops a field the caller may not write rather than erroring, so
    // the request itself may succeed; what matters is the stored value.
    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: member.id,
      overrideAccess: true,
    })
    expect(
      stored.grants ?? [],
      `grants must not be writable by the member (response ${response.status()})`,
    ).toHaveLength(0)
  })

  test('a module administrator cannot grant a role, their own module’s included', async ({
    context,
  }) => {
    const administrator = await auth.createUser({
      roles: ['content:administrator'],
    })
    const someone = await auth.createUser()
    await auth.signIn(context, administrator)

    await context.request.patch(`/api/users/${someone.id}`, {
      data: { grants: [{ role: 'content:author' }] },
      failOnStatusCode: false,
    })

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      id: someone.id,
      overrideAccess: true,
    })
    expect(stored.grants ?? [], 'only a superuser assigns roles').toHaveLength(
      0,
    )
  })

  test('a superuser grants a role from a request, stamped, but never the superuser’s', async ({
    context,
  }) => {
    const superuser = await auth.createAdmin()
    const someone = await auth.createUser()
    await auth.signIn(context, superuser)

    const minted = await context.request.patch(`/api/users/${someone.id}`, {
      data: { grants: [{ role: 'core:superuser' }] },
      failOnStatusCode: false,
    })
    expect(
      minted.status(),
      'a taken-over superuser must not be able to mint another',
    ).toBe(403)

    const unknown = await context.request.patch(`/api/users/${someone.id}`, {
      data: { grants: [{ role: 'content:nobody' }] },
      failOnStatusCode: false,
    })
    expect(unknown.status(), 'a role nobody declared is refused').toBe(400)

    const granted = await context.request.patch(`/api/users/${someone.id}`, {
      data: {
        grants: [{ note: 'writes the newsletter', role: 'content:author' }],
      },
      failOnStatusCode: false,
    })
    expect(granted.ok()).toBe(true)

    const payload = await getPayloadClient()
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: someone.id,
      overrideAccess: true,
    })
    expect(stored.grants).toHaveLength(1)
    expect(stored.grants?.[0]).toMatchObject({
      grantedBy: superuser.id,
      role: 'content:author',
    })
    expect(stored.grants?.[0]?.grantedAt).toBeTruthy()
  })
})

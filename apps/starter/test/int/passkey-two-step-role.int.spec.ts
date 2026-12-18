import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'

import { getAccessRegistry } from '@pravahaone/core/access'
import { GRANT_SUPERUSER_CONTEXT } from '@pravahaone/core/plugin'

import configPromise from '@/payload.config'

/**
 * A member who registers a passkey has a second step, so a role that asks
 * for two-step verification counts for them: with the session they
 * registered it in, or after a sign-in by the passkey, neither of which
 * is a password sign-in.
 */

let payload: Payload
let userId: number | string | undefined
const stamp = Date.now().toString(36)

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

afterAll(async () => {
  getAccessRegistry(payload).enforceTwoFactor = false
  if (userId !== undefined) {
    await payload.delete({
      collection: 'passkeys',
      overrideAccess: true,
      where: { user: { equals: userId } },
    })
    await payload.delete({
      collection: 'users',
      id: userId,
      overrideAccess: true,
    })
  }
})

describe('a superuser whose second step is a passkey', () => {
  it('opens the admin panel once two-step verification is enforced', async () => {
    const user = await payload.create({
      collection: 'users',
      data: {
        email: `passkey-role-${stamp}@example.test`,
        emailVerified: true,
        grants: [{ role: 'core:superuser' }],
        name: 'Passkey Role',
      } as never,
      // As `payload users:grant-role` grants it.
      context: { [GRANT_SUPERUSER_CONTEXT]: true },
      overrideAccess: true,
    })
    userId = user.id
    // What Better Auth stores when the passkey is registered.
    await payload.create({
      collection: 'passkeys',
      data: {
        backedUp: false,
        counter: 0,
        credentialID: `credential-${stamp}`,
        deviceType: 'singleDevice',
        name: 'Key',
        publicKey: `key-${stamp}`,
        user: user.id,
      } as never,
      overrideAccess: true,
    })
    getAccessRegistry(payload).enforceTwoFactor = true

    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: user.id,
      overrideAccess: true,
    })
    const req = await createPayloadRequest({ payload })
    req.user = { ...stored, collection: 'users' } as never
    const admin = payload.collections.users!.config.access.admin
    expect(admin && (await admin({ req, slug: 'users' }))).toBe(true)
  })

  it('opens it with the account marked enrolled, as an app sets it', async () => {
    const stored = await payload.findByID({
      collection: 'users',
      depth: 0,
      id: userId!,
      overrideAccess: true,
    })
    const req = await createPayloadRequest({ payload })
    req.user = {
      ...stored,
      collection: 'users',
      twoFactorEnabled: true,
    } as never
    const admin = payload.collections.users!.config.access.admin
    expect(admin && (await admin({ req, slug: 'users' }))).toBe(true)
  })
})

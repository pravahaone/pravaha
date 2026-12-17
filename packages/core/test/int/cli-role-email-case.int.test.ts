import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '../../dev/payload.config'
import { grantRole, revokeRole } from '../../src/cli/users'

/**
 * `users:grant-role` and
 * `users:revoke-role` must find an account whatever the case of the address
 * typed; email addresses are stored lower-cased.
 */

let payload: Payload
let user: { email: string; id: number | string }

beforeAll(async () => {
  payload = await getPayload({ config })
  user = (await payload.create({
    collection: 'users',
    data: {
      email: `case-desk-${Date.now()}@example.com`,
      password: 'case-password-1A',
    } as never,
    overrideAccess: true,
  })) as never
})

afterAll(async () => {
  await payload
    .delete({ collection: 'users', id: user.id, overrideAccess: true })
    .catch(() => {})
  await payload.db.destroy?.()
})

const run = async (
  command: typeof grantRole,
  args: Record<string, unknown>,
) => {
  const errors: string[] = []
  const logger = payload.logger
  // The logger itself underneath, so its other levels still write.
  const spy = Object.assign(Object.create(logger) as typeof logger, {
    error: (message: unknown) => errors.push(String(message)),
  })
  ;(payload as unknown as { logger: unknown }).logger = spy
  try {
    const code = await command.handler({
      args: args as never,
      getPayload: async () => payload,
    } as never)
    return { code, errors }
  } finally {
    ;(payload as unknown as { logger: unknown }).logger = logger
  }
}

describe('the case of the address typed at the shell', () => {
  it('grant-role and revoke-role find the account', async () => {
    const stored = (await payload.findByID({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
    })) as unknown as {
      email: string
    }
    expect(stored.email, 'stored lower-case').toBe(stored.email.toLowerCase())
    const typed = stored.email.toUpperCase()

    const granted = await run(grantRole, {
      email: typed,
      roles: ['core:superuser'],
    })
    expect
      .soft(
        granted.errors,
        `grant-role ${typed}: ${granted.errors.join(' | ')}`,
      )
      .toEqual([])
    expect.soft(granted.code, 'grant-role exit code').not.toBe(1)

    const revoked = await run(revokeRole, {
      email: typed,
      roles: ['core:superuser'],
    })
    expect
      .soft(
        revoked.errors,
        `revoke-role ${typed}: ${revoked.errors.join(' | ')}`,
      )
      .toEqual([])
    expect.soft(revoked.code, 'revoke-role exit code').not.toBe(1)
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Payload } from 'payload'

import { bootstrapAdmins } from '../src/users/bootstrap-admins'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('BOOTSTRAP_ADMIN_EMAILS', () => {
  it('grants nothing to an account whose address is not verified yet', async () => {
    vi.stubEnv('BOOTSTRAP_ADMIN_EMAILS', 'owner@example.org')
    const update = vi.fn()
    const warn = vi.fn()
    const payload = {
      findOne: async () => ({
        email: 'owner@example.org',
        emailVerified: false,
        id: 1,
      }),
      logger: { error: vi.fn(), warn },
      update,
    } as unknown as Payload
    await bootstrapAdmins(payload)
    expect(update).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(
      { email: 'owner@example.org' },
      expect.stringMatching(/not verified/),
    )
  })
})

import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/access', () => ({
  getAccessRegistry: () => ({ enforceTwoFactor: false }),
  getRolesHeld: () => [
    { key: 'content:editor', requires: { twoFactor: true } },
  ],
}))

const { reportTwoFactor } = await import('../src/users/report-two-factor')

describe('the boot line on roles that ask for two-step verification', () => {
  it('counts the accounts and names their roles, never their addresses', async () => {
    const warn = vi.fn()
    const payload = {
      find: async () => ({
        docs: [
          { email: 'editor@example.com', id: 1 },
          { email: 'enrolled@example.com', id: 2, twoFactorEnabled: true },
        ],
      }),
      logger: { error: vi.fn(), warn },
    }
    await reportTwoFactor(payload as never)
    expect(warn).toHaveBeenCalledTimes(1)
    const logged = JSON.stringify(warn.mock.calls[0])
    expect(logged).not.toContain('@example.com')
    expect(warn.mock.calls[0]![0]).toEqual({
      count: 1,
      roles: ['content:editor'],
    })
  })
})

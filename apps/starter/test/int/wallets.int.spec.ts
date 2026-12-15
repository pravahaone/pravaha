import { afterEach, describe, expect, it, vi } from 'vitest'

import { createTestWalletOptions } from '@pravahaone/payload-reservation/testing'

/**
 * The site's phone wallets, built from its `.env` at import: each
 * whole or not at all, a PEM as written or base64 on one line.
 */
const VARIABLES = [
  'APPLE_WALLET_CERTIFICATE',
  'APPLE_WALLET_KEY',
  'APPLE_WALLET_KEY_PASSPHRASE',
  'APPLE_WALLET_PASS_TYPE_ID',
  'APPLE_WALLET_TEAM_ID',
  'GOOGLE_WALLET_CREDENTIALS_JSON',
  'GOOGLE_WALLET_ISSUER_ID',
]

const walletsWith = async (env: Record<string, string>) => {
  for (const name of VARIABLES) vi.stubEnv(name, env[name])
  vi.resetModules()
  return import('@/adapters/wallets')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('the wallets', () => {
  const wallet = createTestWalletOptions()
  const appleEnv = () => ({
    APPLE_WALLET_CERTIFICATE: Buffer.from(wallet.apple.certificate).toString(
      'base64',
    ),
    APPLE_WALLET_KEY: wallet.apple.key,
    APPLE_WALLET_PASS_TYPE_ID: 'pass.test.pravaha.ticket',
    APPLE_WALLET_TEAM_ID: 'TESTTEAM00',
  })

  it('reads each wallet whole, a PEM as written or base64 on one line', async () => {
    const wallets = await walletsWith({
      ...appleEnv(),
      GOOGLE_WALLET_CREDENTIALS_JSON: JSON.stringify({
        client_email: wallet.google.serviceAccount.clientEmail,
        private_key: wallet.google.serviceAccount.privateKey,
      }),
      GOOGLE_WALLET_ISSUER_ID: wallet.google.issuerId,
    })
    expect(wallets.appleWallet).toEqual({
      certificate: wallet.apple.certificate.trim(),
      key: wallet.apple.key.trim(),
      passTypeIdentifier: 'pass.test.pravaha.ticket',
      teamIdentifier: 'TESTTEAM00',
    })
    expect(wallets.googleWallet).toEqual(wallet.google)
    const none = await walletsWith({})
    expect([none.appleWallet, none.googleWallet]).toEqual([
      undefined,
      undefined,
    ])
  })

  it('refuses a wallet partly set, or set to something it cannot read', async () => {
    const { APPLE_WALLET_KEY: _key, ...withoutKey } = appleEnv()
    await expect(walletsWith(withoutKey)).rejects.toThrow(
      /APPLE_WALLET_KEY is unset/,
    )
    // Blank is unset.
    await expect(
      walletsWith({ ...appleEnv(), APPLE_WALLET_KEY: ' ' }),
    ).rejects.toThrow(/APPLE_WALLET_KEY is unset/)
    await expect(
      walletsWith({ ...appleEnv(), APPLE_WALLET_CERTIFICATE: 'not a PEM' }),
    ).rejects.toThrow(/APPLE_WALLET_CERTIFICATE is set but is not a PEM/)
    await expect(
      walletsWith({
        GOOGLE_WALLET_CREDENTIALS_JSON: '{not json',
        GOOGLE_WALLET_ISSUER_ID: '3388000000000000000',
      }),
    ).rejects.toThrow(/is not JSON/)
    await expect(
      walletsWith({
        GOOGLE_WALLET_CREDENTIALS_JSON: '{}',
        GOOGLE_WALLET_ISSUER_ID: '3388000000000000000',
      }),
    ).rejects.toThrow(/no client_email or private_key/)
  })
})

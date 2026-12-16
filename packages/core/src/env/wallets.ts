import type {
  AppleWalletOptions,
  GoogleWalletOptions,
} from '@pravahaone/payload-reservation/options'

const trimmed = (value: string | undefined) => value?.trim() || undefined

/**
 * Returns whether every one of `names` is set: false when none is, and
 * throws, naming the unset, when only some are.
 */
const allOrNone = (wallet: string, names: readonly string[]): boolean => {
  const missing = names.filter((name) => !trimmed(process.env[name]))
  if (missing.length === names.length) return false
  if (missing.length > 0) {
    throw new Error(
      `${wallet} is partly configured: ${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} unset. Set every one of ${names.join(', ')}, or none.`,
    )
  }
  return true
}

/**
 * Returns the PEM in variable `name`, written as it is or base64-encoded onto
 * one line, as a host's settings page wants a multi-line value; throws when
 * it is neither.
 */
const pem = (name: string): string => {
  const raw = trimmed(process.env[name])!
  const text = raw.startsWith('-----BEGIN')
    ? raw
    : Buffer.from(raw, 'base64').toString('utf8').trim()
  if (!text.startsWith('-----BEGIN')) {
    throw new Error(
      `${name} is set but is not a PEM; it must be the PEM itself or the PEM base64-encoded onto one line.`,
    )
  }
  return text
}

/**
 * Returns the reservation module's `wallet.apple` as the environment sets it:
 * every `APPLE_WALLET_*` variable, or none. A wallet partly set, or a PEM that
 * cannot be read, is refused, naming the variable.
 */
export const getAppleWalletSettings = (): AppleWalletOptions | undefined => {
  if (
    !allOrNone('Apple Wallet', [
      'APPLE_WALLET_PASS_TYPE_ID',
      'APPLE_WALLET_TEAM_ID',
      'APPLE_WALLET_CERTIFICATE',
      'APPLE_WALLET_KEY',
    ])
  ) {
    return undefined
  }
  const passphrase = trimmed(process.env.APPLE_WALLET_KEY_PASSPHRASE)
  return {
    certificate: pem('APPLE_WALLET_CERTIFICATE'),
    key: pem('APPLE_WALLET_KEY'),
    ...(passphrase ? { keyPassphrase: passphrase } : {}),
    passTypeIdentifier: trimmed(process.env.APPLE_WALLET_PASS_TYPE_ID)!,
    teamIdentifier: trimmed(process.env.APPLE_WALLET_TEAM_ID)!,
  }
}

/**
 * Returns the reservation module's `wallet.google` as the environment sets it:
 * the issuer and the service account's JSON key as one line, or neither.
 */
export const getGoogleWalletSettings = (): GoogleWalletOptions | undefined => {
  if (
    !allOrNone('Google Wallet', [
      'GOOGLE_WALLET_ISSUER_ID',
      'GOOGLE_WALLET_CREDENTIALS_JSON',
    ])
  ) {
    return undefined
  }
  let key: { client_email?: unknown; private_key?: unknown }
  try {
    key = JSON.parse(process.env.GOOGLE_WALLET_CREDENTIALS_JSON!) as typeof key
  } catch {
    throw new Error(
      "GOOGLE_WALLET_CREDENTIALS_JSON is set but is not JSON; it must be the service account's key as one line of JSON.",
    )
  }
  if (
    typeof key.client_email !== 'string' ||
    typeof key.private_key !== 'string'
  ) {
    throw new Error(
      "GOOGLE_WALLET_CREDENTIALS_JSON has no client_email or private_key; it must be the service account's JSON key.",
    )
  }
  return {
    issuerId: trimmed(process.env.GOOGLE_WALLET_ISSUER_ID)!,
    serviceAccount: {
      clientEmail: key.client_email,
      privateKey: key.private_key,
    },
  }
}

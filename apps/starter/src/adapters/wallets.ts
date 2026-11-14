import type {
  AppleWalletOptions,
  GoogleWalletOptions,
} from '@pravahaone/payload-reservation'

/*
  The phone wallets a ticket is offered to, as this site's `.env`
  sets them: each wallet whole, or not at all. A wallet partly set, or set
  to something that cannot be read, is refused at boot, naming the
  variable, rather than found out from a guest. The variables are the ones
  reservation's boot report names.
*/

const trimmed = (value: string | undefined) => value?.trim() || undefined

/** Every one of `names` set, none, or a refusal naming the unset. */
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

/** A PEM as written, or base64-encoded onto one line, as a host's settings page wants a multi-line value. */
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

const apple = (): AppleWalletOptions | undefined => {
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

/** The issuer, and the service account's JSON key as one line. */
const google = (): GoogleWalletOptions | undefined => {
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

/** Reservation's `wallet.apple`. */
export const appleWallet = apple()

/** Reservation's `wallet.google`. */
export const googleWallet = google()

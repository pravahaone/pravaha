import { createPrivateKey, X509Certificate } from 'node:crypto'

import { APPLE_WWDR_G4 } from '@pravahaone/payload-reservation/lib'
import {
  DEFAULT_CHECK_IN_OPENS_MINUTES_BEFORE,
  DEFAULT_DEADLINES,
  DEFAULT_LARGEST_PARTY,
  type ResolvedReservationOptions,
} from '@pravahaone/payload-reservation/options'

import type { ConfigDescriber, ConfigEntry, ConfigWarning } from './report'

// The report on the variables a Pravaha site keeps the reservation
// plugin's settings in, read beside the options the plugin resolved.

const SELF_SERVICE_HOURS_VAR = 'RESERVATION_SELF_SERVICE_DEADLINE_HOURS'
const REMINDER_HOURS_VAR = 'RESERVATION_REMINDER_HOURS_BEFORE'
const LARGEST_PARTY_VAR = 'RESERVATION_LARGEST_PARTY'
const CHECK_IN_OPENS_VAR = 'RESERVATION_CHECK_IN_OPENS_MINUTES_BEFORE'
const APPLE_WALLET_PASS_TYPE_VAR = 'APPLE_WALLET_PASS_TYPE_ID'
const APPLE_WALLET_TEAM_VAR = 'APPLE_WALLET_TEAM_ID'
const APPLE_WALLET_CERTIFICATE_VAR = 'APPLE_WALLET_CERTIFICATE'
const APPLE_WALLET_KEY_VAR = 'APPLE_WALLET_KEY'
const APPLE_WALLET_PASSPHRASE_VAR = 'APPLE_WALLET_KEY_PASSPHRASE'
const GOOGLE_WALLET_ISSUER_VAR = 'GOOGLE_WALLET_ISSUER_ID'
const GOOGLE_WALLET_CREDENTIALS_VAR = 'GOOGLE_WALLET_CREDENTIALS_JSON'

/**
 * The reservation plugin's line of the boot-time report: the three
 * hours and the largest party as resolved, and whether each is the
 * default or the site's. The variables are named so the report can
 * say where a value came from and flag an unknown one under the prefix.
 */
export const describeDeadlines =
  ({
    checkInOpensMinutesBefore,
    deadlines,
    largestParty,
  }: ResolvedReservationOptions): ConfigDescriber =>
  () => {
    const entry = (
      envVar: string,
      name: string,
      value: number,
      fallback: number,
    ): ConfigEntry => ({
      envVar,
      name,
      source: value === fallback ? 'default' : 'env',
      value: `${value}h`,
    })
    return {
      domain: 'reservation',
      entries: [
        entry(
          SELF_SERVICE_HOURS_VAR,
          'hours before the start until which a guest may change or cancel',
          deadlines.selfServiceHours,
          DEFAULT_DEADLINES.selfServiceHours,
        ),
        entry(
          REMINDER_HOURS_VAR,
          'hours before a registration’s start that its reminder is sent',
          deadlines.reminderHoursBefore,
          DEFAULT_DEADLINES.reminderHoursBefore,
        ),
        {
          envVar: LARGEST_PARTY_VAR,
          name: 'largest party per registration, unless the event sets one',
          source: largestParty === DEFAULT_LARGEST_PARTY ? 'default' : 'env',
          value: largestParty === null ? '(none: no limit)' : `${largestParty}`,
        },
        {
          envVar: CHECK_IN_OPENS_VAR,
          name: 'check-in opens (minutes before a session), unless the event sets it',
          source:
            checkInOpensMinutesBefore === DEFAULT_CHECK_IN_OPENS_MINUTES_BEFORE
              ? 'default'
              : 'env',
          value: `${checkInOpensMinutesBefore} min`,
        },
      ],
      envPrefix: 'RESERVATION_',
      knownEnvVars: [
        SELF_SERVICE_HOURS_VAR,
        REMINDER_HOURS_VAR,
        LARGEST_PARTY_VAR,
        CHECK_IN_OPENS_VAR,
      ],
      warnings: [],
    }
  }

/** Days before a certificate's end from which the report warns. */
const CERTIFICATE_WARNING_DAYS = 30

const day = (date: Date) => date.toISOString().slice(0, 10)

/** A certificate's end, and a warning when it is near or past. */
const certificateEnd = (
  pem: string,
  name: string,
  envVar?: string,
): { value: string; warning?: ConfigWarning } => {
  try {
    const end = new Date(new X509Certificate(pem).validTo)
    const left = (end.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
    return {
      value: `valid until ${day(end)}`,
      ...(left < CERTIFICATE_WARNING_DAYS
        ? {
            warning: {
              ...(envVar ? { envVar } : {}),
              message:
                left < 0
                  ? `The ${name} expired on ${day(end)}: no pass can be signed until it is renewed.`
                  : `The ${name} expires on ${day(end)}: renew it before then.`,
            },
          }
        : {}),
    }
  } catch {
    return {
      value: '(unreadable)',
      warning: {
        ...(envVar ? { envVar } : {}),
        message: `The ${name} is not a certificate this server can read.`,
      },
    }
  }
}

/**
 * A certificate name as short as it is telling: Apple's intermediates are
 * told apart by their unit (`OU=G4`), anything else by its common name.
 */
const shortName = (name: string): string => {
  const part = (key: string) =>
    name
      .split('\n')
      .find((each) => each.startsWith(`${key}=`))
      ?.slice(key.length + 1)
  return part('OU') ?? part('CN') ?? name
}

/**
 * Whether the pass type certificate hangs together: issued (and signed) by
 * the intermediate the passes carry, and the key's own. Either mismatch
 * makes Wallet refuse every pass, and a guest is the first to see it; the
 * report says so at boot. A certificate that cannot be read at all is
 * `certificateEnd`'s warning.
 */
const passTypeWarnings = (
  apple: NonNullable<ResolvedReservationOptions['wallet']['apple']>,
  wwdr: string,
): ConfigWarning[] => {
  let certificate: X509Certificate
  let intermediate: X509Certificate
  try {
    certificate = new X509Certificate(apple.certificate)
    intermediate = new X509Certificate(wwdr)
  } catch {
    return []
  }
  const warnings: ConfigWarning[] = []
  if (
    !certificate.checkIssued(intermediate) ||
    !certificate.verify(intermediate.publicKey)
  ) {
    const issuer = shortName(certificate.issuer)
    const carried = shortName(intermediate.subject)
    warnings.push({
      envVar: APPLE_WALLET_CERTIFICATE_VAR,
      message: `The Apple Wallet pass type certificate was issued under ${issuer}, not the WWDR intermediate the passes carry (${carried}): Wallet refuses every pass. Name the intermediate that issued it in \`wallet.apple.wwdr\`.`,
    })
  }
  try {
    const key = createPrivateKey({
      key: apple.key,
      ...(apple.keyPassphrase ? { passphrase: apple.keyPassphrase } : {}),
    })
    if (!certificate.checkPrivateKey(key)) {
      warnings.push({
        envVar: APPLE_WALLET_KEY_VAR,
        message:
          'The Apple Wallet key is not the pass type certificate’s: no pass it signs verifies. Export the certificate and its key together.',
      })
    }
  } catch {
    warnings.push({
      envVar: APPLE_WALLET_KEY_VAR,
      message:
        'The Apple Wallet key cannot be read: it is not a private key, or its passphrase is wrong.',
    })
  }
  return warnings
}

/**
 * Apple Wallet's line of the boot report: the pass type, and when its
 * certificate and the WWDR intermediate run out, which no pass is signed
 * past; a warning when the certificate was not issued by that
 * intermediate or is not the key's. Never the key.
 */
export const describeAppleWallet =
  ({ wallet }: ResolvedReservationOptions): ConfigDescriber =>
  (env) => {
    const { apple } = wallet
    const source = env[APPLE_WALLET_PASS_TYPE_VAR] ? 'env' : 'default'
    const entries: ConfigEntry[] = [
      {
        envVar: APPLE_WALLET_PASS_TYPE_VAR,
        name: 'pass type',
        source: apple ? source : 'default',
        value: apple
          ? `${apple.passTypeIdentifier} (team ${apple.teamIdentifier})`
          : '(none: tickets are not offered to Apple Wallet)',
      },
    ]
    const warnings: ConfigWarning[] = []
    if (apple) {
      const certificate = certificateEnd(
        apple.certificate,
        'Apple Wallet pass type certificate',
        APPLE_WALLET_CERTIFICATE_VAR,
      )
      const wwdr = certificateEnd(
        apple.wwdr ?? APPLE_WWDR_G4,
        "Apple's WWDR intermediate certificate",
      )
      entries.push(
        {
          envVar: APPLE_WALLET_CERTIFICATE_VAR,
          name: 'certificate',
          source,
          value: certificate.value,
        },
        {
          name: 'WWDR intermediate',
          source: apple.wwdr ? 'env' : 'default',
          value: `${apple.wwdr ? 'the site’s' : 'G4, shipped'}, ${wwdr.value}`,
        },
      )
      for (const warning of [certificate.warning, wwdr.warning]) {
        if (warning) warnings.push(warning)
      }
      warnings.push(...passTypeWarnings(apple, apple.wwdr ?? APPLE_WWDR_G4))
    }
    return {
      domain: 'apple wallet',
      entries,
      envPrefix: 'APPLE_WALLET_',
      knownEnvVars: [
        APPLE_WALLET_PASS_TYPE_VAR,
        APPLE_WALLET_TEAM_VAR,
        APPLE_WALLET_CERTIFICATE_VAR,
        APPLE_WALLET_KEY_VAR,
        APPLE_WALLET_PASSPHRASE_VAR,
      ],
      warnings,
    }
  }

/**
 * Google Wallet's line of the boot report: the issuer and the service
 * account that signs its links. Never the key.
 */
export const describeGoogleWallet =
  ({ wallet }: ResolvedReservationOptions): ConfigDescriber =>
  (env) => {
    const { google } = wallet
    const source = env[GOOGLE_WALLET_ISSUER_VAR] ? 'env' : 'default'
    return {
      domain: 'google wallet',
      entries: google
        ? [
            {
              envVar: GOOGLE_WALLET_ISSUER_VAR,
              name: 'issuer',
              source,
              value: google.issuerId,
            },
            {
              envVar: GOOGLE_WALLET_CREDENTIALS_VAR,
              name: 'service account',
              source,
              value: google.serviceAccount.clientEmail,
            },
          ]
        : [
            {
              envVar: GOOGLE_WALLET_ISSUER_VAR,
              name: 'issuer',
              source: 'default',
              value: '(none: tickets are not offered to Google Wallet)',
            },
          ],
      envPrefix: 'GOOGLE_WALLET_',
      knownEnvVars: [GOOGLE_WALLET_ISSUER_VAR, GOOGLE_WALLET_CREDENTIALS_VAR],
      warnings: [],
    }
  }

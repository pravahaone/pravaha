import { parseEnvBoolean, parseEnvNumber } from './parsers'

const trimmed = (value: string | undefined) => value?.trim() || undefined

/** What the site's email adapter is built from, by `EMAIL_ADAPTER`. */
export type EmailSettings =
  | {
      adapter: 'resend'
      options: {
        apiKey: string
        defaultFromAddress: string
        defaultFromName: string
      }
    }
  | {
      adapter: 'nodemailer'
      options: {
        defaultFromAddress: string
        defaultFromName: string
        transportOptions: {
          auth?: { pass: string; user: string }
          connectionTimeout: number
          greetingTimeout: number
          host: string
          port: number
          secure: boolean
          socketTimeout: number
        }
      }
    }

/**
 * Returns the email adapter `EMAIL_ADAPTER` names, or Resend where its key
 * is set, with its options; undefined with neither, and Payload logs mail
 * instead of sending it. One named without what it needs is refused,
 * naming the variable. Never Nodemailer without a host: given none, it
 * opens a test account on Ethereal, a third party's server.
 */
export const getEmailSettings = (): EmailSettings | undefined => {
  const named = process.env.EMAIL_ADAPTER?.trim().toLowerCase()
  const apiKey = trimmed(process.env.RESEND_API_KEY)
  const adapter =
    named === 'resend' || named === 'nodemailer'
      ? named
      : apiKey
        ? 'resend'
        : undefined
  // Placeholders: the messaging module sends as `mail.sender` or the site's
  // own name and address.
  const from = {
    defaultFromAddress:
      trimmed(process.env.EMAIL_FROM_ADDRESS) ?? 'hello@example.com',
    defaultFromName: trimmed(process.env.EMAIL_FROM_NAME) ?? 'Website',
  }
  if (adapter === 'resend') {
    if (!apiKey) {
      throw new Error(
        'EMAIL_ADAPTER names resend but RESEND_API_KEY is not set.',
      )
    }
    return { adapter, options: { apiKey, ...from } }
  }
  if (adapter !== 'nodemailer') return undefined
  const host = trimmed(process.env.SMTP_HOST)
  if (!host) {
    throw new Error('EMAIL_ADAPTER names nodemailer but SMTP_HOST is not set.')
  }
  const port = parseEnvNumber(process.env.SMTP_PORT) ?? 587
  const user = trimmed(process.env.SMTP_USER)
  return {
    adapter,
    options: {
      ...from,
      transportOptions: {
        // Nodemailer waits minutes by default; a stalled server fails in
        // seconds instead.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        host,
        port,
        secure: parseEnvBoolean(process.env.SMTP_SECURE) ?? port === 465,
        socketTimeout: 15_000,
        ...(user ? { auth: { pass: process.env.SMTP_PASS ?? '', user } } : {}),
      },
    },
  }
}

/** What the site's bulk mailer is built from, by `BULK_EMAIL_ADAPTER`. */
export type BulkEmailSettings = {
  adapter: 'resend'
  options: { apiKey: string }
}

/**
 * Returns the bulk mailer `BULK_EMAIL_ADAPTER` names, or Resend where
 * `BULK_EMAIL_RESEND_API_KEY` is set, with its options; undefined with
 * neither, and a mailing goes only to the sink. Its settings are its own:
 * nothing is read from the email adapter's, though both may hold one key.
 * Resend named without its key is refused, naming the variable.
 */
export const getBulkEmailSettings = (): BulkEmailSettings | undefined => {
  const named = process.env.BULK_EMAIL_ADAPTER?.trim().toLowerCase()
  const apiKey = trimmed(process.env.BULK_EMAIL_RESEND_API_KEY)
  if (named !== 'resend' && !apiKey) return undefined
  if (!apiKey) {
    throw new Error(
      'BULK_EMAIL_ADAPTER names resend but BULK_EMAIL_RESEND_API_KEY is not set.',
    )
  }
  return { adapter: 'resend', options: { apiKey } }
}

/** What the site's text-message gateway is built from, by `SMS_PROVIDER`. */
export type SmsSettings =
  | { dir: string | undefined; provider: 'sink' }
  | {
      options: {
        accountSid: string
        authToken: string
        defaultFrom: string | undefined
        messagingServiceSid: string | undefined
        webhook: false
      }
      provider: 'twilio'
    }

/**
 * Returns the gateway `SMS_PROVIDER` names: the development sink, or
 * Twilio from the account SID, the auth token and a sender (a number in
 * `TWILIO_FROM` or a Messaging Service); undefined for none. Twilio named
 * without what it needs is refused, naming the variable.
 */
export const getSmsSettings = (): SmsSettings | undefined => {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase()
  if (provider === 'sink') {
    return { dir: trimmed(process.env.SMS_SINK_DIR), provider }
  }
  if (provider !== 'twilio') return undefined
  const accountSid = trimmed(process.env.TWILIO_ACCOUNT_SID)
  const authToken = trimmed(process.env.TWILIO_AUTH_TOKEN)
  const defaultFrom = trimmed(process.env.TWILIO_FROM)
  const messagingServiceSid = trimmed(process.env.TWILIO_MESSAGING_SERVICE_SID)
  if (!accountSid) {
    throw new Error(
      'SMS_PROVIDER names twilio but TWILIO_ACCOUNT_SID is not set.',
    )
  }
  if (!authToken) {
    throw new Error(
      'SMS_PROVIDER names twilio but TWILIO_AUTH_TOKEN is not set.',
    )
  }
  if (!defaultFrom && !messagingServiceSid) {
    throw new Error(
      'SMS_PROVIDER names twilio but neither TWILIO_FROM nor TWILIO_MESSAGING_SERVICE_SID is set.',
    )
  }
  return {
    options: {
      accountSid,
      authToken,
      // The SMS plugin refuses a text with no sender before the adapter
      // sees it; Twilio sends by the service and ignores this when one is set.
      defaultFrom: defaultFrom ?? messagingServiceSid,
      messagingServiceSid,
      webhook: false,
    },
    provider,
  }
}

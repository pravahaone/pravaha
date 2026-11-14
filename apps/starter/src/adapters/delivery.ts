import type { SMSAdapter } from '@elghaied/payload-plugin-sms'
import { twilioAdapter } from '@elghaied/payload-plugin-sms/twilio'

import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { resendAdapter } from '@payloadcms/email-resend'
import type { EmailAdapter } from 'payload'

import { envBoolean, envNumber } from '@pravahaone/core/env'
import { resendBulk, sinkSmsAdapter } from '@pravahaone/payload-messaging'

/*
  Delivery as this site's `.env` names it. The email adapter is the
  one `EMAIL_ADAPTER` names of the two Payload ships, or Resend where its
  key is set; with neither, Payload logs mail instead of sending it. An
  adapter or a gateway named without what it needs is refused at boot,
  naming the variable, rather than at a member's first code. The variables
  are the ones messaging's boot report reads.
*/

const trimmed = (value: string | undefined) => value?.trim() || undefined

const named = process.env.EMAIL_ADAPTER?.trim().toLowerCase()
const resendKey = trimmed(process.env.RESEND_API_KEY)
const adapter =
  named === 'resend' || named === 'nodemailer'
    ? named
    : resendKey
      ? 'resend'
      : undefined

// Placeholders: messaging sends as `mail.sender` or the site's own name and address.
const defaults = {
  defaultFromAddress:
    trimmed(process.env.EMAIL_FROM_ADDRESS) ?? 'hello@example.com',
  defaultFromName: trimmed(process.env.EMAIL_FROM_NAME) ?? 'Website',
}

const email = (): EmailAdapter | Promise<EmailAdapter> | undefined => {
  if (adapter === 'resend') {
    if (!resendKey) {
      throw new Error(
        'EMAIL_ADAPTER names resend but RESEND_API_KEY is not set.',
      )
    }
    return resendAdapter({ apiKey: resendKey, ...defaults })
  }
  if (adapter !== 'nodemailer') return undefined
  // Never without a host: given none, Nodemailer opens a test account on a stranger's server.
  const host = trimmed(process.env.SMTP_HOST)
  if (!host) {
    throw new Error('EMAIL_ADAPTER names nodemailer but SMTP_HOST is not set.')
  }
  const port = envNumber(process.env.SMTP_PORT) ?? 587
  const user = trimmed(process.env.SMTP_USER)
  return nodemailerAdapter({
    ...defaults,
    transportOptions: {
      host,
      port,
      secure: envBoolean(process.env.SMTP_SECURE) ?? port === 465,
      ...(user ? { auth: { pass: process.env.SMTP_PASS ?? '', user } } : {}),
    },
  })
}

/*
  The gateway `SMS_PROVIDER` names: the development sink, or Twilio from
  the account SID, the auth token and a sender, a number in `TWILIO_FROM`
  or a Messaging Service, which Twilio picks the number from.
*/
const sms = (): SMSAdapter | undefined => {
  const provider = process.env.SMS_PROVIDER?.trim().toLowerCase()
  if (provider === 'sink') {
    return sinkSmsAdapter(trimmed(process.env.SMS_SINK_DIR))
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
  return twilioAdapter({
    accountSid,
    authToken,
    defaultFrom,
    messagingServiceSid,
    webhook: false,
  })
}

/** Payload's `email` adapter, which the messaging module wraps. */
export const emailAdapter = email()

/**
 * The sender of a mailing: Resend's batch API beside its adapter; nothing
 * batches over SMTP.
 */
export const bulkMailer =
  adapter === 'resend' && resendKey
    ? resendBulk({ apiKey: resendKey })
    : undefined

/** The SMS plugin's gateway, or none. */
export const smsAdapter = sms()

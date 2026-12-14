import { twilioAdapter } from '@elghaied/payload-plugin-sms/twilio'

import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { resendAdapter } from '@payloadcms/email-resend'

import { emailSettings, smsSettings } from '@pravahaone/core/env'
import { resendBulk, sinkSmsAdapter } from '@pravahaone/payload-messaging'

// Delivery as this site's `.env` names it (`emailSettings`, `smsSettings`).
const email = emailSettings()
const sms = smsSettings()

/** Payload's `email` adapter, which the messaging module wraps. */
export const emailAdapter =
  email?.adapter === 'resend'
    ? resendAdapter(email.options)
    : email?.adapter === 'nodemailer'
      ? nodemailerAdapter(email.options)
      : undefined

/**
 * The sender of a mailing: Resend's batch API beside its adapter; nothing
 * batches over SMTP.
 */
export const bulkMailer =
  email?.adapter === 'resend'
    ? resendBulk({ apiKey: email.options.apiKey })
    : undefined

/** The SMS plugin's gateway, or none. */
export const smsAdapter =
  sms?.provider === 'sink'
    ? sinkSmsAdapter(sms.dir)
    : sms?.provider === 'twilio'
      ? twilioAdapter(sms.options)
      : undefined

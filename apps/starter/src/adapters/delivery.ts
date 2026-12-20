import { twilioAdapter } from '@elghaied/payload-plugin-sms/twilio'

import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { resendAdapter } from '@payloadcms/email-resend'

import {
  getBulkEmailSettings,
  getEmailSettings,
  getSmsSettings,
} from '@pravahaone/core/env'
import { resendBulk, sinkSmsAdapter } from '@pravahaone/payload-messaging'

// Delivery as this site's `.env` names it.
const email = getEmailSettings()
const bulk = getBulkEmailSettings()
const sms = getSmsSettings()

/** Payload's `email` adapter, which the messaging module wraps. */
export const emailAdapter =
  email?.adapter === 'resend'
    ? resendAdapter(email.options)
    : email?.adapter === 'nodemailer'
      ? nodemailerAdapter(email.options)
      : undefined

/** The sender of a mailing: Resend's batch API, from settings of its own. */
export const bulkMailer = bulk
  ? resendBulk({ apiKey: bulk.options.apiKey })
  : undefined

/** The SMS plugin's gateway, or none. */
export const smsAdapter =
  sms?.provider === 'sink'
    ? sinkSmsAdapter(sms.dir)
    : sms?.provider === 'twilio'
      ? twilioAdapter(sms.options)
      : undefined

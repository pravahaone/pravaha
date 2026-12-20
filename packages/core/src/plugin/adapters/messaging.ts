import type { Config } from 'payload'

import { getMessagingOptions } from '@pravahaone/payload-messaging'
import { isSmsConfigured } from '@pravahaone/payload-messaging/server'

import {
  describeEmail,
  describeSms,
  assertBulkMailerInProduction,
  assertNoMailSinkInProduction,
  assertNoSmsSinkInProduction,
} from '../../env/messaging'
import { createTranslatedLabel } from '../../translations/labels'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry } from '../registry'

/**
 * Registers what the platform knows of the messaging module: its two domains
 * of the boot report, read from the options it resolved and the environment,
 * and the text messages a privacy policy covers where the site's SMS plugin
 * sends them; it throws on a mail or text-message sink in a production
 * build, and on a site that sends mailings (`mailings`) with no bulk mailer
 * there. `pravaha()` calls it once every plugin has
 * run, so `config.email` is the site's adapter or none.
 */
export const registerMessaging = (
  config: Config,
  { mailings }: { mailings: boolean },
): void => {
  const resolved = getMessagingOptions(config)
  assertNoMailSinkInProduction(resolved.mail.sink, config.serverURL)
  assertNoSmsSinkInProduction(config.serverURL)
  if (mailings) {
    assertBulkMailerInProduction(resolved.mail.bulk, config.serverURL)
  }
  requirePravahaRegistry(config).describers.push(
    describeEmail(resolved, { given: Boolean(config.email), mailings }),
    describeSms,
  )
  registerPolicy(config, {
    features: {
      texts: {
        label: createTranslatedLabel('core:policy.texts'),
        on: isSmsConfigured,
      },
    },
    values: {
      failedMailDays: {
        label: createTranslatedLabel('core:policy.failedMailDays'),
        // A disabled plugin schedules no cleanup, so failed mail is kept.
        read: () =>
          resolved.disabled || resolved.mail.failedJobDays === false
            ? null
            : String(resolved.mail.failedJobDays),
      },
    },
  })
}

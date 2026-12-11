import type { Config } from 'payload'

import { messagingOptions } from '@pravahaone/payload-messaging'
import { smsConfigured } from '@pravahaone/payload-messaging/server'

import {
  describeEmail,
  describeSms,
  refuseMailSinkInProduction,
  refuseSmsSinkInProduction,
} from '../../env/messaging'
import { tr } from '../../translations/labels'
import { registerPolicy } from '../policy'
import { pravahaRegistry } from '../registry'

/**
 * What the platform knows of the messaging plugin:
 * its two domains of the boot report, read from the options it resolved
 * and the environment, and the text messages a privacy policy covers where
 * the site's SMS plugin sends them; a mail or text-message sink in a
 * production build is refused. `pravaha()` calls it once every plugin has
 * run, so `config.email` is the site's adapter or none.
 */
export const withMessaging = (config: Config): void => {
  const resolved = messagingOptions(config)
  refuseMailSinkInProduction(resolved.mail.sink, config.serverURL)
  refuseSmsSinkInProduction(config.serverURL)
  pravahaRegistry(config).describers.push(
    describeEmail(resolved, { given: Boolean(config.email) }),
    describeSms,
  )
  registerPolicy(config, {
    features: {
      texts: {
        label: tr('core:policy.texts'),
        on: smsConfigured,
      },
    },
    values: {
      failedMailDays: {
        label: tr('core:policy.failedMailDays'),
        // A disabled plugin schedules no cleanup, so failed mail is kept.
        read: () =>
          resolved.disabled || resolved.mail.failedJobDays === false
            ? null
            : String(resolved.mail.failedJobDays),
      },
    },
  })
}

import type { Config } from 'payload'

import { translateOptions } from '@pravahaone/payload-translate'

import { describeTranslate } from '../../env/translate'
import { tr } from '../../translations/labels'
import { registerPolicy } from '../policy'
import { pravahaRegistry } from '../registry'

/**
 * What the platform knows of the translation plugin:
 * its domain of the boot report, read from the options it resolved, and the
 * machine translation a privacy policy covers where a vendor runs; a
 * disabled plugin resolves no vendor, and the report says it is disabled.
 * `pravaha()` calls it once every plugin has run.
 */
export const withTranslate = (config: Config, disabled: boolean): void => {
  pravahaRegistry(config).describers.push(
    describeTranslate(translateOptions(config), { disabled }),
  )
  registerPolicy(config, {
    features: {
      machineTranslation: {
        label: tr('core:policy.machineTranslation'),
        on: (payload) => translateOptions(payload).provider !== undefined,
      },
    },
  })
}

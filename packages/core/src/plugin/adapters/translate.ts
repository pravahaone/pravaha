import type { Config } from 'payload'

import { getTranslateOptions } from '@pravahaone/payload-translate'

import { describeTranslate } from '../../env/translate'
import { createTranslatedLabel } from '../../translations/labels'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry } from '../registry'

/**
 * Registers what the platform knows of the translate module: its domain of
 * the boot report, read from the options it resolved, and the
 * machine translation a privacy policy covers where a vendor runs; a
 * disabled plugin resolves no vendor, and the report says it is disabled.
 * `pravaha()` calls it once every plugin has run.
 */
export const registerTranslate = (config: Config, disabled: boolean): void => {
  requirePravahaRegistry(config).describers.push(
    describeTranslate(getTranslateOptions(config), { disabled }),
  )
  registerPolicy(config, {
    features: {
      machineTranslation: {
        label: createTranslatedLabel('core:policy.machineTranslation'),
        on: (payload) => getTranslateOptions(payload).provider !== undefined,
      },
    },
  })
}

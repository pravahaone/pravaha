import type { Config } from 'payload'

import { requirePravahaRegistry, type PravahaRegistry } from './registry'

/**
 * Registers `step` to run once every plugin has run, for a module whose
 * config reads what later modules register.
 */
export const registerAfterPlugins = (
  config: Config,
  step: (config: Config, registry: PravahaRegistry) => void,
): Config => {
  requirePravahaRegistry(config).afterPlugins.push(step)
  return config
}

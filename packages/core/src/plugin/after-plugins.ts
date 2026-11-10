import type { Config } from 'payload'

import { pravahaRegistry, type PravahaRegistry } from './registry'

/** Run `step` once every plugin has run, for a module whose config reads what later modules register. */
export const registerAfterPlugins = (
  config: Config,
  step: (config: Config, registry: PravahaRegistry) => void,
): Config => {
  pravahaRegistry(config).afterPlugins.push(step)
  return config
}

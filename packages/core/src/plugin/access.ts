import type { Config } from 'payload'

import {
  declareCapabilities,
  declareRoles,
  type CapabilityDeclaration,
  type RoleInput,
} from '../access/capabilities'
import { requirePravahaRegistry } from './registry'

/**
 * Declare the capabilities a module's checks name:
 * `<module>.<act>`, each with a sentence saying what its holder can do. The
 * admin's Roles view is made from these, so a capability without a
 * description is refused.
 */
export const registerCapabilities = (
  config: Config,
  module: string,
  capabilities: readonly CapabilityDeclaration[],
): Config => {
  declareCapabilities(
    requirePravahaRegistry(config).access,
    module,
    capabilities,
  )
  return config
}

/**
 * Declare a module's preset roles: bundles of capabilities, in
 * code. A site declares roles of its own the same way, under its own
 * module name, and switches a preset on or off in `pravaha.config.ts`
 * (`access.roles`), which is applied here so a module need not know.
 */
export const registerRoles = (
  config: Config,
  module: string,
  roles: readonly RoleInput[],
): Config => {
  const registry = requirePravahaRegistry(config)
  const switches = registry.config.access.roles
  declareRoles(
    registry.access,
    module,
    roles.map((role) => {
      const enabled = switches[`${module}:${role.key}`]
      return enabled === undefined ? role : { ...role, enabled }
    }),
  )
  return config
}

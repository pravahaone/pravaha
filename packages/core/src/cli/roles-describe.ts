import { strictObject, z } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { getAccessRegistry } from '../access'
import { getDescribedRoles } from '../admin/describe'

/**
 * `payload roles:describe`: the roles this site declares, read from what
 * the checks run on, so it cannot say something the site does not do. The admin's Roles view shows the same thing.
 */
export const describeRoles = defineCLICommand({
  description:
    'Describe the roles this site declares: what each is for and may do. `--role <module>:<role>` for one.',
  examples: [
    'payload roles:describe',
    'payload roles:describe --role reservation:check-in',
    'payload roles:describe --json',
  ],
  input: strictObject({
    role: z.optional(
      z.string().check(z.describe('One role, as <module>:<role>.')),
    ),
  }),
  handler: async ({ args, getPayload, isJSON }) => {
    // Building the config is what runs every module's declarations.
    const payload = await getPayload()
    const access = getAccessRegistry(payload)
    const { enforceTwoFactor, roles } = access

    const described = getDescribedRoles(access).filter(
      (role) => !args.role || role.key === args.role,
    )

    if (args.role && described.length === 0) {
      payload.logger.error(
        `Not a role this site declares: ${args.role}. One of: ${[...roles.keys()].sort().join(', ')}.`,
      )
      return 1
    }

    if (!isJSON) {
      for (const role of described) {
        const marks = [
          role.enabled ? 'on' : 'off: shipped, not offered',
          role.panel ? 'opens the admin panel' : 'no admin panel',
          role.scope === 'location' ? 'granted per location (--at)' : null,
          role.twoFactor
            ? `asks for two-step verification${enforceTwoFactor ? '' : ' (not enforced on this site)'}`
            : null,
        ].filter(Boolean)
        payload.logger.info(`${role.key}: ${role.label} [${marks.join('; ')}]`)
        payload.logger.info(`    ${role.description}`)
        for (const capability of role.capabilities) {
          payload.logger.info(
            `    · ${capability.key}${capability.audience ? ` (audience: ${capability.audience})` : ''}: ${capability.description}`,
          )
        }
      }
    }

    return { result: { enforceTwoFactor, roles: described } }
  },
})

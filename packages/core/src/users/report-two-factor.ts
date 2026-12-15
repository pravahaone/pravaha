import type { Payload } from 'payload'

import { getAccessRegistry, getRolesHeld } from '../access'
import { USERS_SLUG } from '../slugs'

/**
 * Logs at boot how many accounts hold a role that asks for two-step
 * verification without having enrolled, and which roles. With
 * `access.enforceTwoFactor` on, those roles grant them nothing until they
 * enroll; with it off, nothing is refused and this line shows what turning it
 * on would do. The line names no one: `payload users:list` does.
 */
export const reportTwoFactor = async (payload: Payload): Promise<void> => {
  try {
    const { docs } = await payload.find({
      collection: USERS_SLUG,
      depth: 0,
      pagination: false,
      overrideAccess: true,
      where: { 'grants.role': { exists: true } },
    })
    const waiting = docs
      .filter(
        (user) => !(user as { twoFactorEnabled?: unknown }).twoFactorEnabled,
      )
      .map((user) =>
        getRolesHeld(getAccessRegistry(payload), user)
          .filter((role) => role.requires.twoFactor)
          .map((role) => role.key),
      )
      .filter((roles) => roles.length > 0)
    if (waiting.length === 0) return

    const enforced = getAccessRegistry(payload).enforceTwoFactor
    payload.logger.warn(
      { count: waiting.length, roles: [...new Set(waiting.flat())].sort() },
      enforced
        ? 'roles: accounts without two-step verification get nothing from these roles until they enroll (payload users:list)'
        : 'roles: accounts without two-step verification hold these roles; nothing is refused while access.enforceTwoFactor is off',
    )
  } catch (err) {
    payload.logger.error({ err }, 'roles: could not read who holds a role')
  }
}

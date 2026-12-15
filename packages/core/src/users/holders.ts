import type { Payload, PayloadRequest } from 'payload'

import {
  getAccessRegistry,
  getRolesHeld,
  hasGrantedCapability,
} from '../access'
import { USERS_SLUG } from '../slugs'

/**
 * The accounts that hold one of `roles` now (`<module>:<role>`), for code
 * that chooses who to tell something: a stay to confirm, an order held.
 * Choosing recipients is not an authorization check and grants nothing. A grant past its end date, or of a role the
 * site has off, is left out, as it is at every check.
 */
export const getRoleHolders = async (
  payload: Payload,
  roles: readonly string[],
  req?: PayloadRequest,
): Promise<{ email: string; id: number | string }[]> => {
  const { docs } = await payload.find({
    collection: USERS_SLUG,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    ...(req ? { req } : {}),
    where: { 'grants.role': { in: [...roles] } },
  })
  return docs
    .filter((user) =>
      getRolesHeld(getAccessRegistry(payload), user).some((role) =>
        roles.includes(role.key),
      ),
    )
    .map((user) => ({ email: user.email, id: user.id }))
}

/**
 * Whoever may do it is told: the accounts that hold any of `capabilities`
 * now, the superuser among them, for code that chooses who to tell there is
 * something to do (a stay to confirm); given a location, only those who hold
 * one there. A superuser holds every job and is told
 * what each is, so a site whose only staff is its superuser still hears of a
 * request. Choosing recipients grants nothing.
 */
export const getCapabilityHolders = async (
  payload: Payload,
  capabilities: string | readonly string[],
  req?: PayloadRequest,
  location?: null | number | string,
): Promise<{ email: string; id: number | string }[]> => {
  const asked = typeof capabilities === 'string' ? [capabilities] : capabilities
  const { docs } = await payload.find({
    collection: USERS_SLUG,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    ...(req ? { req } : {}),
    where: { 'grants.role': { exists: true } },
  })
  return docs
    .filter((user) =>
      asked.some((capability) =>
        hasGrantedCapability(
          getAccessRegistry(payload),
          user,
          capability,
          location,
        ),
      ),
    )
    .map((user) => ({ email: user.email, id: user.id }))
}

/**
 * Who a plugin tells, answered by the roles: the
 * addresses of whoever holds one of `capabilities` now, at the location the
 * plugin names where it names one, once each, for a plugin's `notify`
 * option.
 */
export const createHolderRecipients =
  (...capabilities: readonly string[]) =>
  async ({
    location,
    payload,
    req,
  }: {
    location?: null | number | string
    payload: Payload
    req?: PayloadRequest
  }): Promise<string[]> => [
    ...new Set(
      (await getCapabilityHolders(payload, capabilities, req, location))
        .map(({ email }) => email)
        .filter(Boolean),
    ),
  ]

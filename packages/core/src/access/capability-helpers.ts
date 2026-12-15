import type {
  Access,
  FieldAccess,
  PayloadRequest,
  SanitizedConfig,
} from 'payload'

import { requirePermissionAnswer as answeredOf } from '@pravahaone/shared/payload'

import {
  getAccessRegistry,
  getCapabilityScope,
  hasCapability,
} from './capabilities'
import { attachCapabilityDeclaration } from './declare'

/** What a check reads of a request: the config the predicate sits on, and who is asking. */
export type CapabilityRequest = Pick<PayloadRequest, 'payload' | 'user'>

/** The three helpers every module's access rules are written with. */
export type CapabilityHelpers = {
  /** Collection or global access by any of the capabilities; it asks of the person alone, never narrowing a result set. */
  can: (...capabilities: readonly string[]) => Access
  /** Field level: readable, or writable, by a capability (or any of several). */
  canFieldLevel: (...capabilities: readonly string[]) => FieldAccess
  /** Whether the request's user holds any of the capabilities. */
  hasAnyPermission: (
    req: CapabilityRequest,
    ...capabilities: readonly string[]
  ) => boolean
}

/** One permission a site gives of the request's person, answered at once. */
export type Permission = (args: { req: CapabilityRequest }) => boolean

/**
 * A permission a site answers by location: `true` everywhere,
 * `false` nowhere, else the ids of the locations where it holds.
 */
export type ScopedPermission = (args: {
  req: CapabilityRequest
}) => boolean | readonly string[]

/**
 * A site's answer, refused unless a boolean: an async permission's promise or
 * a `Where` would otherwise read as yes, or, compared to `true`, lock
 * everyone out with no word why.
 */
export const requirePermissionAnswer = (
  answer: unknown,
  permission: string,
): boolean => answeredOf('access', permission, answer)

/**
 * A module's access helpers over the site's permissions: `permissions` names each one's capability, `readAccess` reads them
 * off the request's config. A capability none answers is refused when a
 * rule asking it is built, or when it is asked.
 */
export const createPermissionHelpers = <K extends string>(
  permissions: Readonly<Record<K, string>>,
  readAccess: (config: SanitizedConfig) => Readonly<Record<K, Permission>>,
): CapabilityHelpers => {
  const nameOf = new Map(
    (Object.keys(permissions) as K[]).map((name) => [permissions[name], name]),
  )
  const requirePermissionName = (capability: string): K => {
    const name = nameOf.get(capability)
    if (name === undefined) {
      throw new Error(`access: no permission answers "${capability}".`)
    }
    return name
  }
  const hasAnyPermission: CapabilityHelpers['hasAnyPermission'] = (
    req,
    ...capabilities
  ) => {
    const access = readAccess(req.payload.config)
    return capabilities.some((capability) => {
      const name = requirePermissionName(capability)
      return requirePermissionAnswer(access[name]({ req }), `\`${name}\``)
    })
  }
  // A rule is built when its collection is, at boot: one asking a
  // capability no permission answers is refused there, not at a request.
  const createAccessRule = (capabilities: readonly string[]) => {
    capabilities.forEach(requirePermissionName)
    return attachCapabilityDeclaration(
      ({ req }: { req: CapabilityRequest }) =>
        hasAnyPermission(req, ...capabilities),
      capabilities,
    )
  }
  return {
    can: (...capabilities) => createAccessRule(capabilities),
    canFieldLevel: (...capabilities) => createAccessRule(capabilities),
    hasAnyPermission,
  }
}

/**
 * A module's permissions answered by the roles `pravaha()` keeps on the
 * request's config; without it, nobody holds one.
 * Those named in `byLocation` answer with the locations a per-location
 * grant holds at; any other permission of a capability declared per location
 * holds only where it holds everywhere.
 */
export const createRolePermissions = <
  const D extends Readonly<Record<string, string>>,
  const L extends keyof D = never,
>(
  permissions: D,
  { byLocation = [] }: { byLocation?: readonly L[] } = {},
): { [K in keyof D]: K extends L ? ScopedPermission : Permission } =>
  Object.fromEntries(
    Object.entries(permissions).map(([name, capability]) => [
      name,
      ({ req }: { req: CapabilityRequest }) => {
        const access = getAccessRegistry(req.payload.config)
        const scope = getCapabilityScope(access, req.user, capability)
        if ((byLocation as readonly string[]).includes(name)) {
          return scope === true || (scope.length > 0 && scope)
        }
        return access.capabilities.get(capability)?.scope === 'location'
          ? scope === true
          : hasCapability(access, req.user, capability)
      },
    ]),
  ) as { [K in keyof D]: K extends L ? ScopedPermission : Permission }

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

/** What an access check reads of a request: its Payload and who asks. */
export type CapabilityRequest = Pick<PayloadRequest, 'payload' | 'user'>

/** The three helpers every module's access rules are written with. */
export type CapabilityHelpers = {
  /** Returns a collection or global rule for any of the capabilities. */
  can: (...capabilities: readonly string[]) => Access
  /** Returns a field access rule for any of the capabilities. */
  canFieldLevel: (...capabilities: readonly string[]) => FieldAccess
  /** Returns whether the request's person has any of the capabilities. */
  hasAnyPermission: (
    req: CapabilityRequest,
    ...capabilities: readonly string[]
  ) => boolean
}

/** A permission the site answers about the request's person, synchronously. */
export type Permission = (args: { req: CapabilityRequest }) => boolean

/**
 * A permission a site answers by location: `true` everywhere,
 * `false` nowhere, else the ids of the locations where it holds.
 */
export type ScopedPermission = (args: {
  req: CapabilityRequest
}) => boolean | readonly string[]

/**
 * Returns `answer` when it is a boolean and throws otherwise: an async
 * permission's promise or a `Where` would read as true, or, compared with
 * `true`, refuse everyone without an error.
 */
export const requirePermissionAnswer = (
  answer: unknown,
  permission: string,
): boolean => answeredOf('access', permission, answer)

/**
 * Returns a module's access helpers over the site's permissions.
 * `permissions` maps each permission's name to its capability, and
 * `readAccess` reads the permissions from the request's config. A capability
 * no permission answers throws when a rule naming it is built, or when it is
 * asked.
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
 * Returns a module's permissions answered by the roles `pravaha()` keeps on
 * the request's config; without `pravaha()`, nobody has one. Those named in
 * `byLocation` answer with the locations a per-location grant names; any
 * other permission of a capability declared per location is true only when
 * a grant gives it everywhere.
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

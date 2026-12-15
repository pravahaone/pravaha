import {
  createAccessRegistry,
  declareCapabilities,
  declareRoles,
  PANEL_CAPABILITY,
  type AccessRegistry,
} from './capabilities'
import { CORE_CAPABILITIES, CORE_ROLES } from './core-roles'

/**
 * For unit tests, which build no Payload config: the platform's own roles
 * and stand-ins for the content roles `getGrantsForLegacyNames` maps to, so
 * `{ grants: [{ role: 'content:administrator' }] }` means what it means in a
 * running site. An integration test reads its config's instead.
 */
export const createTestAccessRegistry = (): AccessRegistry => {
  const access = createAccessRegistry()
  declareCapabilities(access, 'core', CORE_CAPABILITIES)
  declareRoles(access, 'core', CORE_ROLES)
  declareContentStandIns(access)
  return access
}

/** Stand-ins for the content roles `getGrantsForLegacyNames` maps to, where content's own are not declared. */
export const declareContentStandIns = (access: AccessRegistry): void => {
  for (const key of ['administrator', 'author'] as const) {
    if (access.roles.has(`content:${key}`)) continue
    declareRoles(access, 'content', [
      {
        key,
        label: key,
        description: `A stand-in for content:${key} in a test.`,
        grants: [PANEL_CAPABILITY],
      },
    ])
  }
}

/** A request as an access function reads it: `user`, on a config whose declarations are `access`. */
export const createTestRequest = (
  access: AccessRegistry,
  user: unknown = null,
) =>
  ({
    payload: { config: { custom: { pravaha: { access } } } },
    user,
  }) as never

/** A user document holding `roles` (`<module>:<role>`), as far as a check reads one. */
export const createTestUser = (
  ...roles: readonly string[]
): { grants: { role: string }[] } => ({
  grants: roles.map((role) => ({ role })),
})

const LEGACY_NAMES: Record<string, string> = {
  admin: 'core:superuser',
  author: 'content:author',
  editor: 'content:administrator',
}

/**
 * `grants` for a test account described by the role names the platform had
 * before capabilities (`admin`, `editor`, `author`; `member` is no grant), for the integration tests of a module whose checks are not
 * rewired yet. A test of a rewired module names its roles:
 * `createTestUser('reservation:check-in').grants`.
 */
export const getGrantsForLegacyNames = (
  names: readonly string[],
): { note: string; role: string }[] =>
  names
    .filter((name) => name in LEGACY_NAMES)
    .map((name) => ({ note: 'test', role: LEGACY_NAMES[name] as string }))

/** The `context` a test's Local API write carries to grant `core:superuser`, as the shell's (`GRANT_SUPERUSER_CONTEXT`). */
export const GRANT_SUPERUSER_TEST_CONTEXT = {
  pravahaGrantSuperuser: true,
} as const

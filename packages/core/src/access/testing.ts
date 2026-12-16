import {
  createAccessRegistry,
  declareCapabilities,
  declareRoles,
  PANEL_CAPABILITY,
  type AccessRegistry,
} from './capabilities'
import { CORE_CAPABILITIES, CORE_ROLES } from './core-roles'

/**
 * Returns a registry for unit tests, which build no Payload config: the
 * platform's own roles and stand-ins for the content roles
 * `getGrantsForLegacyNames` maps to, so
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

/** Declares stand-ins for the content roles a test names, where none exist. */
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

/** Returns a request as an access check reads it: `user`, on `access`. */
export const createTestRequest = (
  access: AccessRegistry,
  user: unknown = null,
) =>
  ({
    payload: { config: { custom: { pravaha: { access } } } },
    user,
  }) as never

/** Returns a user document holding `roles` (`<module>:<role>`). */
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
 * Returns `grants` for the role names `admin` (the superuser), `editor` and
 * `author`; `member` gives none. A test of a module's role names it.
 */
export const getGrantsForLegacyNames = (
  names: readonly string[],
): { note: string; role: string }[] =>
  names
    .filter((name) => name in LEGACY_NAMES)
    .map((name) => ({ note: 'test', role: LEGACY_NAMES[name] as string }))

/** The `context` that grants `core:superuser`, as `GRANT_SUPERUSER_CONTEXT`. */
export const GRANT_SUPERUSER_TEST_CONTEXT = {
  pravahaGrantSuperuser: true,
} as const

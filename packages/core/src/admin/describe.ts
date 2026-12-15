import {
  PANEL_CAPABILITY,
  SUPERUSER_ROLE,
  type AccessRegistry,
  type RoleDeclaration,
} from '../access'
import { getWords } from '../access/capabilities'
import { buildStaticLabel } from '../translations/labels'

const EVERY_CAPABILITY = buildStaticLabel(
  (file) => file.core['roles.everyCapability'],
)
const NOT_DECLARED = buildStaticLabel((file) => file.core['roles.notDeclared'])

/** A role as the admin shows it, in `language`: the declaration, with what it bundles spelled out. */
export type DescribedRole = {
  /** What it bundles; `audience` names the group a capability that is one stands for. */
  capabilities: { audience?: string; description: string; key: string }[]
  description: string
  enabled: boolean
  /** Granted from a shell only, never from the panel. */
  fromShellOnly: boolean
  key: string
  label: string
  module: string
  panel: boolean
  /** `location`: granted per location, each grant naming where. */
  scope: 'location' | 'site'
  twoFactor: boolean
}

export const describeRole = (
  { capabilities }: AccessRegistry,
  role: RoleDeclaration,
  language = 'en',
): DescribedRole => {
  return {
    capabilities:
      role.grants === '*'
        ? [{ description: getWords(EVERY_CAPABILITY, language), key: '*' }]
        : role.grants.map((key) => {
            const declared = capabilities.get(key)
            return {
              ...(declared?.audience
                ? { audience: declared.audience.label }
                : {}),
              description: getWords(
                declared?.description ?? NOT_DECLARED,
                language,
              ),
              key,
            }
          }),
    description: getWords(role.description, language),
    enabled: role.enabled,
    fromShellOnly: role.key === SUPERUSER_ROLE,
    key: role.key,
    label: getWords(role.label, language),
    module: role.module,
    panel: role.grants === '*' || role.grants.includes(PANEL_CAPABILITY),
    scope: role.scope,
    twoFactor: role.requires.twoFactor,
  }
}

/**
 * Every role this site declares, read from what the checks run on, in `language`: core's first, then by module and key.
 */
export const getDescribedRoles = (
  access: AccessRegistry,
  language = 'en',
): DescribedRole[] =>
  [...access.roles.values()]
    .sort(
      (a, b) =>
        Number(b.module === 'core') - Number(a.module === 'core') ||
        a.key.localeCompare(b.key),
    )
    .map((role) => describeRole(access, role, language))

/** The modules a role works in: its own, and those of the capabilities it bundles; never `core`. */
export const getModules = (role: RoleDeclaration): string[] => [
  ...new Set(
    [
      role.module,
      ...(role.grants === '*'
        ? []
        : role.grants.map((capability) => capability.split('.')[0] ?? '')),
    ].filter((module) => module && module !== 'core'),
  ),
]

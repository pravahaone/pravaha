import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigWarning,
} from './report'

const ENFORCE_VAR = 'ENFORCE_TWO_FACTOR'

const parseSwitch = (raw: string | undefined): boolean | undefined => {
  const value = raw?.trim().toLowerCase()
  if (value === 'true' || value === 'on' || value === '1') return true
  if (value === 'false' || value === 'off' || value === '0') return false
  return undefined
}

/**
 * Whether a role that asks for two-step verification is inert until its
 * holder has enrolled. **On in production, off
 * elsewhere**, unless `pravaha.config.ts` says (`access.enforceTwoFactor`)
 * or, over that, the environment does (`ENFORCE_TWO_FACTOR`).
 *
 * The variable exists for the one case the config cannot tell apart: a
 * production build that is not production. The end-to-end tests run against
 * one, with superusers a fixture made a moment ago and nobody to enroll them.
 * Set to `false` on a real site it opens the panel to a stolen password, so
 * it belongs with the database's credentials and the boot report says so.
 *
 * @param configured `access.enforceTwoFactor` from `pravaha.config.ts`.
 */
export const enforceTwoFactor = (configured: boolean | undefined): boolean =>
  parseSwitch(process.env[ENFORCE_VAR]) ??
  configured ??
  process.env.NODE_ENV === 'production'

/** The boot report's lines for who may do what. */
export const describeAccess =
  ({
    configured,
    denyByDefault,
  }: {
    configured: boolean | undefined
    denyByDefault: 'enforce' | 'report'
  }): ConfigDescriber =>
  () => {
    const production = process.env.NODE_ENV === 'production'
    const fallback = configured ?? production
    const resolved = resolveEntry<boolean>({
      envVar: ENFORCE_VAR,
      fallback,
      name: 'two-step verification for roles',
      parsed: parseSwitch(process.env[ENFORCE_VAR]),
      raw: process.env[ENFORCE_VAR],
      render: (value) =>
        value
          ? 'enforced: a role that asks for it is inert until its holder enrolls'
          : 'not enforced: the boot log names who would be affected',
    })
    const warnings: ConfigWarning[] = resolved.warning ? [resolved.warning] : []
    if (resolved.entry.source !== 'env') {
      resolved.entry.note =
        configured === undefined
          ? `the default: on in production, off elsewhere (NODE_ENV is ${process.env.NODE_ENV ?? 'unset'})`
          : 'from pravaha.config.ts access.enforceTwoFactor'
    }
    if (production && !resolved.value) {
      warnings.push({
        envVar: ENFORCE_VAR,
        message:
          'Two-step verification is NOT enforced for roles in a production build. A stolen password opens everything its owner may do, the admin panel included. Right for an end-to-end test run; wrong for a site.',
      })
    }
    return {
      domain: 'access',
      entries: [
        resolved.entry,
        {
          name: 'deny-by-default access',
          source: 'default',
          value:
            denyByDefault === 'enforce'
              ? 'enforce'
              : 'report: refuses nothing, logs what it alone would change',
        },
      ],
      knownEnvVars: [ENFORCE_VAR],
      warnings,
    }
  }

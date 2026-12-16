/** Where a reported setting's value came from. */
type ConfigSource = 'default' | 'env' | 'invalid'

/** One setting in the configuration report, as a reader resolved it. */
export type ConfigEntry = {
  /** The variable that supplied (or failed to supply) the value. */
  envVar?: string
  name: string
  /** Extra context, e.g. why a value was ignored. */
  note?: string
  source: ConfigSource
  /** The effective value, rendered for humans. */
  value: string
}

/** Something in a domain's settings worth a reader's attention. */
export type ConfigWarning = {
  envVar?: string
  message: string
}

/** One domain of the configuration report: its settings and its warnings. */
export type ConfigDomain = {
  domain: string
  entries: ConfigEntry[]
  /**
   * Variables the domain reads. With `envPrefix`, anything else under the
   * prefix is flagged.
   */
  knownEnvVars: readonly string[]
  envPrefix?: string
  warnings: ConfigWarning[]
}

/**
 * A domain's describer, kept beside its reader and handed the environment the
 * report reads rather than reading it itself. The describers make the boot
 * report and `payload config:show`, which tell what each setting resolved to
 * and where it came from: a variable set but unusable (IGNORED, with its raw
 * value), a variable set but read by nothing (with a spelling suggestion),
 * and a domain's own warnings across its variables.
 */
export type ConfigDescriber = (
  env: Record<string, string | undefined>,
) => ConfigDomain

const truncate = (value: string, limit = 32): string =>
  value.length <= limit ? value : `${value.slice(0, limit)}…`

/**
 * Resolves one setting from its parsed environment value and its fallback,
 * recording which won. A variable that is set but unparseable is reported as
 * ignored, with a warning, rather than being indistinguishable from unset; an
 * empty one is unset.
 */
export const resolveEntry = <T>({
  envVar,
  fallback,
  name,
  parsed,
  raw,
  render = String,
}: {
  envVar: string
  fallback: T
  name: string
  /** The reader's parse of `raw`, or undefined when it could not be used. */
  parsed: T | undefined
  /** `process.env[envVar]`, untouched. */
  raw: string | undefined
  render?: (value: T) => string
}): { entry: ConfigEntry; value: T; warning?: ConfigWarning } => {
  if (parsed !== undefined) {
    return {
      entry: { envVar, name, source: 'env', value: render(parsed) },
      value: parsed,
    }
  }

  // An empty value is unset, as a blank line in .env.example leaves it.
  if (raw !== undefined && raw.trim() !== '') {
    return {
      entry: {
        envVar,
        name,
        note: `ignored ${JSON.stringify(truncate(raw))}`,
        source: 'invalid',
        value: render(fallback),
      },
      value: fallback,
      warning: {
        envVar,
        message:
          `${envVar}=${JSON.stringify(truncate(raw))} could not be used, ` +
          `falling back to ${render(fallback)}.`,
      },
    }
  }

  return {
    entry: { envVar, name, source: 'default', value: render(fallback) },
    value: fallback,
  }
}

const editDistance = (a: string, b: string): number => {
  if (a === b) return 0
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)

  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    previous = current
  }

  return previous[b.length]!
}

const nearest = (
  value: string,
  candidates: readonly string[],
): string | undefined => {
  let best: string | undefined
  let bestDistance = Infinity

  for (const candidate of candidates) {
    const distance = editDistance(value, candidate)
    if (distance < bestDistance) {
      bestDistance = distance
      best = candidate
    }
  }

  if (best === undefined) return undefined
  const limit = Math.max(2, Math.floor(best.length / 4))
  return bestDistance <= limit ? best : undefined
}

/**
 * Returns the variables under a domain's prefix that no reader knows about:
 * the failure with no other symptom, since an unset variable and a misspelled
 * one behave the same.
 */
export const scanForUnknownVars = ({
  env = process.env,
  envPrefix,
  knownEnvVars,
}: {
  env?: Record<string, string | undefined>
  envPrefix?: string
  knownEnvVars: readonly string[]
}): ConfigWarning[] => {
  if (!envPrefix) return []
  const known = new Set(knownEnvVars)

  return Object.keys(env)
    .filter((key) => key.startsWith(envPrefix) && !known.has(key))
    .sort()
    .map((key) => {
      const suggestion = nearest(key, knownEnvVars)
      return {
        envVar: key,
        message:
          `${key} is set but nothing reads it. It has no effect.` +
          (suggestion ? ` Did you mean ${suggestion}?` : ''),
      }
    })
}

const SENSITIVE_NAME = /SECRET|KEY|TOKEN|PASSWORD|CREDENTIAL|DSN/i
const CONNECTION_NAME = /_URI$|_URL$/i

/**
 * Returns whether a value is a secret: a URL is one when it carries
 * credentials, and a value that is no URL always is.
 */
const carriesCredentials = (value: string): boolean => {
  try {
    const url = new URL(value)
    return url.username !== '' || url.password !== ''
  } catch {
    return true
  }
}

/**
 * Redacts any entry whose rendered value contains the value of a
 * secret-looking environment variable. A describer should never render a
 * secret; this catches one that does by mistake.
 */
export const redactSecrets = (
  entries: ConfigEntry[],
  env: Record<string, string | undefined> = process.env,
): ConfigEntry[] => {
  const secrets = Object.entries(env)
    .filter(([name, value]) => {
      if ((value?.length ?? 0) < 8) return false
      if (SENSITIVE_NAME.test(name)) return true
      return CONNECTION_NAME.test(name) && carriesCredentials(value!)
    })
    .map(([, value]) => value!)

  return entries.map((entry) => {
    const leaked = secrets.some((secret) => entry.value.includes(secret))
    if (!leaked) return entry
    return {
      ...entry,
      note: 'value withheld: matched a secret environment variable',
      value: '«redacted»',
    }
  })
}

/** Returns a domain's own warnings plus the unknown-variable scan. */
export const getDomainWarnings = (domain: ConfigDomain): ConfigWarning[] => [
  ...domain.warnings,
  ...scanForUnknownVars({
    envPrefix: domain.envPrefix,
    knownEnvVars: domain.knownEnvVars,
  }),
]

export const getConfigWarnings = (domains: ConfigDomain[]): ConfigWarning[] =>
  domains.flatMap(getDomainWarnings)

const SOURCE_LABEL: Record<ConfigSource, string> = {
  default: 'default',
  env: 'env',
  invalid: 'IGNORED',
}

const SOURCE_MARK: Record<ConfigSource, string> = {
  default: '-',
  env: '*',
  invalid: '!',
}

/**
 * Returns the report as plain text, one line per entry, for a human reading a
 * terminal. Machine consumers take the domains themselves (`--json`).
 */
export const formatConfigReport = (domains: ConfigDomain[]): string[] => {
  const lines: string[] = []

  for (const domain of domains) {
    const entries = redactSecrets(domain.entries)
    if (lines.length > 0) lines.push('')
    lines.push(`[config] ${domain.domain}`)

    const nameWidth = Math.max(0, ...entries.map((entry) => entry.name.length))
    const valueWidth = Math.max(
      0,
      ...entries.map((entry) => entry.value.length),
    )

    for (const entry of entries) {
      const label = SOURCE_LABEL[entry.source]
      const source = entry.source === 'env' ? `${label} ${entry.envVar}` : label
      const parts = [
        `  ${SOURCE_MARK[entry.source]} ${entry.name.padEnd(nameWidth)}`,
        entry.value.padEnd(valueWidth),
        source,
      ]
      if (entry.note) parts.push(`(${entry.note})`)
      lines.push(parts.join('  ').trimEnd())
    }

    for (const warning of getDomainWarnings(domain)) {
      lines.push(`  ! ${warning.message}`)
    }
  }

  return lines
}

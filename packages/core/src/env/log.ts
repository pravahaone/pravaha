import {
  redactSecrets,
  getDomainWarnings,
  type ConfigDescriber,
  type ConfigDomain,
} from './report'

/**
 * The subset of a pino logger the report needs. `payload.logger` satisfies it.
 */
export type ConfigLogger = {
  info: (obj: Record<string, unknown>, msg?: string) => void
  warn: (obj: Record<string, unknown>, msg?: string) => void
}

/** Returns the entries of every describer, run once over `env`. */
export const describeConfig = (
  describers: readonly ConfigDescriber[],
  env: Record<string, string | undefined> = process.env,
): ConfigDomain[] => describers.map((describe) => describe(env))

/**
 * Logs the effective configuration as structured events: one `info` per
 * domain carrying every entry with its value and source, and one `warn` per
 * warning. Pretty in development through pino-pretty, one JSON object per
 * line in production, and filterable either way: no formatting is owned
 * here.
 */
export const logEffectiveConfig = (
  logger: ConfigLogger,
  domains: ConfigDomain[],
): void => {
  for (const domain of domains) {
    const entries: Record<string, Record<string, string>> = {}

    for (const entry of redactSecrets(domain.entries)) {
      entries[entry.name] = {
        value: entry.value,
        source: entry.source,
        ...(entry.envVar ? { envVar: entry.envVar } : {}),
        ...(entry.note ? { note: entry.note } : {}),
      }
    }

    logger.info({ config: domain.domain, entries }, `config: ${domain.domain}`)

    for (const warning of getDomainWarnings(domain)) {
      logger.warn(
        {
          config: domain.domain,
          ...(warning.envVar ? { envVar: warning.envVar } : {}),
        },
        warning.message,
      )
    }
  }
}

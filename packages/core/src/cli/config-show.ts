import { strictObject } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { describeConfig, formatConfigReport } from '../env'
import { requirePravahaRegistry } from '../plugin/registry'

/**
 * The `payload config:show` command, which prints the effective
 * environment-backed configuration of this shell, with the source of every
 * value. Reads the config without
 * connecting to the database, so it works when the database is the problem.
 * A hosting platform injects variables a local run cannot see; for a
 * site the boot log is the source of truth. `--json` returns the
 * domains as data.
 */
export const configShow = defineCLICommand({
  description:
    'Print the effective configuration and where each value came from.',
  examples: ['payload config:show', 'payload config:show --json'],
  input: strictObject({}),
  handler: async ({ getConfig, isJSON }) => {
    const domains = describeConfig(
      requirePravahaRegistry(await getConfig()).describers,
    )

    if (!isJSON) {
      process.stdout.write(formatConfigReport(domains).join('\n') + '\n')
    }

    return { result: { domains } }
  },
})

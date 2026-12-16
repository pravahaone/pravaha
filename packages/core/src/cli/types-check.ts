import { readFile } from 'node:fs/promises'

import { strictObject } from 'payload'
import { defineCLICommand } from 'payload/cli'
import { generateTypes } from 'payload/node'

/**
 * The `payload types:check` command, which checks that the committed
 * `payload-types.ts` is what the config generates; it writes nothing.
 * Payload rewrites the file whenever it boots outside production. A
 * description a plugin words at render time is part of the file too, so a
 * change of wording changes it as a field does.
 */
export const typesCheck = defineCLICommand({
  description:
    'Verify that the generated types file matches the config; fails on drift.',
  examples: ['payload types:check'],
  input: strictObject({}),
  handler: async ({ getConfig, isJSON }) => {
    const config = await getConfig()
    const { outputFile, types } = await generateTypes(config, {
      log: false,
      returnString: true,
    })
    const existing = await readFile(outputFile, 'utf8').catch(() => null)
    if (existing !== types) {
      throw new Error(
        existing === null
          ? `types:check: ${outputFile} does not exist. Run payload generate:types and commit the result.`
          : `types:check: ${outputFile} differs from what the config generates. Run payload generate:types and commit the result.`,
      )
    }
    if (!isJSON) {
      process.stdout.write(`types:check: ${outputFile} matches the config\n`)
    }
    return { result: { matches: true, outputFile } }
  },
})

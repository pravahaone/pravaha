import { readFile } from 'node:fs/promises'

import { strictObject } from 'payload'
import { defineCLICommand } from 'payload/cli'
import { generateTypes } from 'payload/node'

/**
 * `payload types:check`: the committed `payload-types.ts` is what the
 * config generates. Payload writes the file itself whenever it boots
 * outside production, so a stale one is only ever a commit behind; a
 * description a plugin words at render time is resolved into the file
 * too, so a change of wording moves it as a field does. One call to
 * Payload's `generateTypes`, asked for the string rather than the file,
 * compared with what is on disk; nothing is written.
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

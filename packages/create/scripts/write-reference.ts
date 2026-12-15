// Writes the files the scaffold owns into the reference app, for every
// module, as oxfmt formats them there: after a template changes, this
// is how the reference app takes the change, which the unit suite then
// holds it to.
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format } from 'oxfmt'

import oxfmtConfig from '../../../oxfmt.config'
import { getClosure, MODULE_NAMES } from '../src/catalog'
import { buildScaffoldFiles } from '../src/scaffold'

const APP = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../apps/starter',
)

const files = buildScaffoldFiles(new Set(getClosure(MODULE_NAMES)), {
  agents: true,
  stays: true,
  workspace: true,
})
for (const [path, text] of Object.entries(files)) {
  const filepath = join(APP, path)
  // oxfmt reports a parse error rather than throwing; never write over the file.
  const { code, errors } = await format(filepath, text, oxfmtConfig)
  if (errors.length > 0) throw new Error(`${path}: ${errors[0]!.message}`)
  writeFileSync(filepath, code)
}
console.log(`write-reference: ${Object.keys(files).length} files`)

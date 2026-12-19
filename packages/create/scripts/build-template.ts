// Writes the template into `dist/template`, after the compile has made
// `dist`: the package's `build` runs it last.
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { writeTemplate } from './template'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..')

writeTemplate(resolve(PACKAGE, '../..'), join(PACKAGE, 'dist/template'))

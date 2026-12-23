import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * What the scaffold reads from the workspace it was built in, carried for a
 * site made outside one: the template's `template.json`.
 */
export type Template = {
  /** react-day-picker's locales: each export's name by its code. */
  calendarLocales: Record<string, string>
  compilerOptions: Record<string, unknown>
  /** The text of a site's `oxlint.config.ts`. */
  lintConfig: string
  /** The patch files a site's `pnpm-workspace.yaml` names, from the root. */
  patches: string[]
  /** Each package's range, written out; the workspace's stay `workspace:`. */
  specifiers: Record<string, string>
  /** The Node range and the pnpm release, from the root's `package.json`. */
  tools: { node: string; packageManager: string }
  /** The text of a site's `pnpm-workspace.yaml`. */
  workspaceFile: string
}

export type Tools = Template['tools']

/** The lint plugin a site outside a workspace installs by name. */
export const LINT_PLUGIN = 'eslint-plugin-better-tailwindcss'

/** The workspace's own lint plugin, as the template and a site carry it. */
export const LINT_SYNTAX = 'lint/restricted-syntax.mjs'

/** The entry stylesheet of a site outside a workspace, from its root. */
export const STYLESHEET = 'src/app/(frontend)/globals.css'

const HERE = dirname(fileURLToPath(import.meta.url))

/** The template the built package carries, laid out as the workspace is. */
export const TEMPLATE_ROOT = join(HERE, 'template')

/** Returns react-day-picker's locales, each export's name by its code. */
export const readCalendarLocales = (app: string): Record<string, string> =>
  Object.fromEntries(
    Object.entries(
      createRequire(join(app, 'package.json'))(
        'react-day-picker/locale',
      ) as Record<string, { code: string }>,
    ).map(([name, { code }]) => [code, name]),
  )

export const readTemplate = (root: string): Template =>
  JSON.parse(readFileSync(join(root, 'template.json'), 'utf8')) as Template

/** Returns the scaffold's own version, which is the platform's packages'. */
export const readOwnVersion = (): string =>
  (
    JSON.parse(readFileSync(join(HERE, '../package.json'), 'utf8')) as {
      version: string
    }
  ).version

/** Returns every file under `folder`, as paths from it, in name order. */
export const listFiles = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(folder, join(entry.parentPath, entry.name)).replaceAll(
        '\\',
        '/',
      ),
    )
    .sort()

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { strictObject, z } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { messagingOptions } from '@pravahaone/payload-messaging'

import { messageFindings, readMessages } from './message-check'

/** A file's messages, or nothing where it is not there. */
const readIfThere = (file: string): object | undefined =>
  existsSync(file) ? readMessages(file) : undefined

/** The plugins the site depends on, by short name (`profile`), with their folders. */
const installedPlugins = (cwd: string): Map<string, string> => {
  const pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  const plugins = new Map<string, string>()
  for (const name of Object.keys(pkg.dependencies ?? {})) {
    const short = /^@pravahaone\/payload-(.+)$/.exec(name)?.[1]
    if (short) plugins.set(short, join(cwd, 'node_modules', name))
  }
  return plugins
}

/**
 * The account screens read their library's strings, of which profile words
 * only a few itself: a site may word any of the others.
 */
const OPEN = ['profile.authUI.']

/** Every plugin's file of one folder and language, merged: each keeps its own namespace. */
const pagesOf = (plugins: Map<string, string>, file: string): object =>
  Object.assign(
    {},
    ...[...plugins.values()].map(
      (dir) => readIfThere(join(dir, 'messages', file)) ?? {},
    ),
  )

/**
 * `payload locales:check`: a site's own strings against the installed
 * plugins' English, after an upgrade: its page messages
 * (`messages/<locale>.json`), and its mail and text messages, the
 * messaging plugin's `messages` option. Each lists a key English has that
 * neither the site nor the plugins give in that language, a key English
 * lacks, and a message that does not compile or names other arguments.
 */
export const localesCheck = defineCLICommand({
  description:
    "Verify the site's own messages against the installed plugins' English; fails on findings.",
  examples: ['payload locales:check', 'payload locales:check --dir messages'],
  input: strictObject({
    dir: z._default(
      z
        .string()
        .check(
          z.describe(
            "The site's page messages directory, relative to the working directory.",
          ),
        ),
      'messages',
    ),
  }),
  handler: async ({ args, getConfig, isJSON }) => {
    const cwd = process.cwd()
    const plugins = installedPlugins(cwd)
    const findings: string[] = []

    const dir = resolve(args.dir)
    const pages = existsSync(dir)
      ? readdirSync(dir).filter((file) => file.endsWith('.json'))
      : []
    const english = pagesOf(plugins, 'en.json')
    for (const file of pages) {
      findings.push(
        ...messageFindings(english, readMessages(join(dir, file)), {
          open: OPEN,
          shipped: pagesOf(plugins, file),
        }).map((finding) => `${args.dir}/${file}: ${finding}`),
      )
    }

    const { messages } = messagingOptions(await getConfig())
    for (const kind of ['email', 'sms'] as const) {
      for (const [locale, byPlugin] of Object.entries(messages[kind] ?? {})) {
        for (const [plugin, own] of Object.entries(byPlugin)) {
          const where = `messages.${kind}.${locale}.${plugin}`
          // The mail's header and footer are the messaging plugin's own file.
          const folder =
            plugin === 'messaging' ? 'messages' : `messages/${kind}`
          const root = plugins.get(plugin)
          const en = root && readIfThere(join(root, folder, 'en.json'))
          if (!en) {
            findings.push(`${where}: no installed plugin has ${kind} messages`)
            continue
          }
          findings.push(
            ...messageFindings(en, own, {
              shipped: readIfThere(join(root, folder, `${locale}.json`)),
            }).map((finding) => `${where}: ${finding}`),
          )
        }
      }
    }

    if (!isJSON) {
      for (const finding of findings) process.stderr.write(`${finding}\n`)
      process.stdout.write(
        `locales:check: ${pages.length} page file(s), ${findings.length} finding(s)\n`,
      )
    }
    return { exitCode: findings.length ? 1 : undefined, result: { findings } }
  },
})

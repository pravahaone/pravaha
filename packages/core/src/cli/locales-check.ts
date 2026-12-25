import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { strictObject, z } from 'payload'
import { defineCLICommand } from 'payload/cli'
import { deepMergeSimple } from 'payload/shared'

import { getMessagingOptions } from '@pravahaone/payload-messaging'
import {
  getLibraryStrings,
  hasLibraryPack,
} from '@pravahaone/payload-profile/lib'
import { getProfileOptions } from '@pravahaone/payload-profile/options'

import { checkMessages, readMessages } from './message-check'

/** Returns a file's messages, or undefined where the file does not exist. */
const readIfThere = (file: string): object | undefined =>
  existsSync(file) ? readMessages(file) : undefined

/**
 * Returns the modules the site depends on, by short name (`profile`), with
 * their folders.
 */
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

/** A site's mail and text-message words, by kind, language and module. */
type SiteMailMessages = Partial<
  Record<'email' | 'sms', Record<string, Record<string, object>>>
>

/**
 * Returns what a site's mail and text-message words lack or add, each held
 * to its module's English. The donation receipt is a set of its own
 * (`messages/receipt/`), used whole or not at all, so it is held to its own.
 */
export const checkMailMessages = (
  messages: SiteMailMessages,
  plugins: Map<string, string>,
): string[] => {
  const findings: string[] = []
  for (const kind of ['email', 'sms'] as const) {
    for (const [locale, byPlugin] of Object.entries(messages[kind] ?? {})) {
      for (const [plugin, own] of Object.entries(byPlugin)) {
        const where = `messages.${kind}.${locale}.${plugin}`
        // The mail's header and footer are the messaging module's own file.
        const folder = plugin === 'messaging' ? 'messages' : `messages/${kind}`
        const root = plugins.get(plugin)
        if (!root || !readIfThere(join(root, folder, 'en.json'))) {
          findings.push(`${where}: no installed plugin has ${kind} messages`)
          continue
        }
        const { receipt, ...rest } = own as { receipt?: object }
        const receipted =
          plugin === 'donation' && kind === 'email' && receipt !== undefined
        const sets: [string, object, string][] = receipted
          ? [
              [where, rest, folder],
              [`${where}.receipt`, receipt, 'messages/receipt'],
            ]
          : [[where, own, folder]]
        for (const [at, words, from] of sets) {
          findings.push(
            ...checkMessages(
              readIfThere(join(root, from, 'en.json')) ?? {},
              words,
              {
                shipped: readIfThere(join(root, from, `${locale}.json`)),
              },
            ).map((finding) => `${at}: ${finding}`),
          )
        }
      }
    }
  }
  return findings
}

/**
 * The key prefixes a site may word beyond English: the account screens read
 * their library's strings, of which the profile module words only a few; and
 * a site's own line on the page of an event that takes no registrations.
 */
export const OPEN = ['profile.authUI.', 'reservation.event.noRegistration']

/**
 * Returns the English a page file is held to. For a site language the
 * sign-in library has no translation of, that is the modules' English with
 * the library's own strings for the screens under `profile.authUI`: the
 * site words them or they show in English. The strings follow the site's
 * `signIn` options and are read from the installed library.
 */
export const addLibraryEnglish = (
  english: object,
  file: string,
  signIn: Parameters<typeof getLibraryStrings>[0],
): object => {
  const locale = file.replace(/\.json$/, '')
  if (locale.split('-')[0] === 'en' || hasLibraryPack(locale)) return english
  // The modules' English over the library's: profile words a few itself.
  return deepMergeSimple(
    { profile: { authUI: getLibraryStrings(signIn) } },
    english,
  )
}

/**
 * Returns every module's file of one folder and language, merged, each under
 * its own namespace.
 */
const getPages = (plugins: Map<string, string>, file: string): object =>
  Object.assign(
    {},
    ...[...plugins.values()].map(
      (dir) => readIfThere(join(dir, 'messages', file)) ?? {},
    ),
  )

/**
 * The `payload locales:check` command, which checks a site's own strings
 * against the installed modules' English after an upgrade: its page messages
 * (`messages/<locale>.json`), and its mail and text messages, the messaging
 * module's `messages` option. Each lists a key English has that
 * neither the site nor the plugins give in that language, a key English
 * lacks, and a message that does not compile or names other arguments. A
 * language the sign-in library does not translate is also held to the
 * library's strings (`addLibraryEnglish`).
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
    const english = getPages(plugins, 'en.json')
    const config = await getConfig()
    const { signIn } = getProfileOptions(config)
    for (const file of pages) {
      findings.push(
        ...checkMessages(
          plugins.has('profile')
            ? addLibraryEnglish(english, file, signIn)
            : english,
          readMessages(join(dir, file)),
          {
            open: OPEN,
            shipped: getPages(plugins, file),
          },
        ).map((finding) => `${args.dir}/${file}: ${finding}`),
      )
    }

    // A language of the site with no file words none of the library's
    // strings; a module's own falls back to English, by design.
    const { localization } = config
    for (const code of localization ? localization.localeCodes : []) {
      const file = `${code}.json`
      if (pages.includes(file) || !plugins.has('profile')) continue
      findings.push(
        ...checkMessages(
          addLibraryEnglish({}, file, signIn),
          {},
          {
            shipped: getPages(plugins, file),
          },
        ).map((finding) => `${args.dir}/${file}: ${finding}`),
      )
    }

    const { messages } = getMessagingOptions(config)
    findings.push(...checkMailMessages(messages, plugins))

    if (!isJSON) {
      for (const finding of findings) process.stderr.write(`${finding}\n`)
      process.stdout.write(
        `locales:check: ${pages.length} page file(s), ${findings.length} finding(s)\n`,
      )
    }
    return { exitCode: findings.length ? 1 : undefined, result: { findings } }
  },
})

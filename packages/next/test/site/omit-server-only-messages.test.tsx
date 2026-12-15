import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isValidElement, type ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { describe, expect, it, vi } from 'vitest'

import { deepMerge } from '@pravahaone/core/fields'
import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'
import { getLocationMessages } from '@pravahaone/payload-location/messages'
import { getPaymentMessages } from '@pravahaone/payload-payment/messages'
import { getProfileMessages } from '@pravahaone/payload-profile/messages'
import { getPublicationMessages } from '@pravahaone/payload-publication/messages'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import { getStoreMessages } from '@pravahaone/payload-store/messages'
import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

type Messages = { [key: string]: Messages | string }

const MODULES = [
  ['content', getContentMessages],
  ['donation', getDonationMessages],
  ['location', getLocationMessages],
  ['payment', getPaymentMessages],
  ['profile', getProfileMessages],
  ['publication', getPublicationMessages],
  ['reservation', getReservationMessages],
  ['store', getStoreMessages],
  ['subscription', getSubscriptionMessages],
] as const

/** Every module's messages in `locale`, merged as an app merges them. */
const allMessages = async (locale: string, own: object = {}) =>
  [...(await Promise.all(MODULES.map(([, load]) => load(locale)))), own].reduce(
    (merged, namespace) => deepMerge(merged, namespace),
    {},
  ) as Messages

const site = vi.hoisted(() => ({ messages: {} as object }))

vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: false }),
}))
vi.mock('next-intl/server', () => ({
  getMessages: async () => site.messages,
  getTranslations: async () => (key: string) => key,
}))
vi.mock('@pravahaone/payload-profile/auth', () => ({
  getDeclaredHonorifics: () => [],
  getDeclaredHonorificSuffixes: () => [],
}))
vi.mock('../../src/views/shared/site', () => ({
  getContentServer: () => ({ getCachedTermsVersion: () => async () => null }),
  requireLocale: async (_config: unknown, raw: string) => raw,
  matchPayloadLanguage: () => 'en',
  loadPravahaConfig: async () => ({
    site: {
      country: 'US',
      defaultLocale: 'en',
      locales: [{ code: 'en' }],
    },
    theme: {},
  }),
}))

const { SiteLayout } = await import('../../src/views/site/site-layout')
const { SERVER_ONLY } =
  await import('../../src/views/site/omit-server-only-messages')

/** The `messages` the shell hands its client components. */
const handed = async (messages: object) => {
  site.messages = messages
  const tree = await SiteLayout({
    children: null,
    config: Promise.resolve({
      i18n: { supportedLanguages: { en: {} } },
      routes: {},
    }) as never,
    params: Promise.resolve({ locale: 'en' }),
  })
  const find = (node: ReactNode): unknown => {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = find(child)
        if (found !== undefined) return found
      }
      return undefined
    }
    if (!isValidElement<{ children?: ReactNode; messages?: unknown }>(node))
      return undefined
    if (node.type === NextIntlClientProvider) return node.props.messages ?? null
    return find(node.props.children)
  }
  return find(tree) as Messages | null | undefined
}

const at = (messages: Messages | null | undefined, path: string) =>
  path
    .split('.')
    .reduce<Messages | string | undefined>(
      (node, key) => (typeof node === 'object' ? node[key] : undefined),
      messages ?? undefined,
    )

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)

/** The source files of this package, of core and of every module. */
const sources = (() => {
  const roots = [
    join(here, '../../src'),
    // Core's `fields` entry sits one folder below its source root.
    join(dirname(require.resolve('@pravahaone/core/fields')), '..'),
    ...MODULES.map(([name]) =>
      dirname(require.resolve(`@pravahaone/payload-${name}/messages`)),
    ),
    // The starter's components, which a new site starts from.
    join(here, '../../../../apps/starter/src'),
  ].filter((root) => existsSync(root))
  const files: { path: string; text: string }[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      // The command line's checks are never part of a page.
      if (entry.isDirectory()) {
        if (entry.name !== 'cli') walk(path)
      } else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts'))
        files.push({ path, text: readFileSync(path, 'utf8') })
    }
  }
  for (const root of roots) walk(root)
  return files
})()

/** A file whose components may run in the browser. */
const isClient = ({ text }: { text: string }) =>
  /^['"]use client['"]/m.test(text) || /\buseTranslations\(/.test(text)

const MODULE_NAMES: readonly string[] = MODULES.map(([name]) => name)

/** The text without its comments, which name keys they do not read. */
const code = (text: string) =>
  text.replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/^\s*\/\/.*$/gm, '')

/**
 * Message keys written out whole (`'donation.badges.monthly'`), but a
 * server translator's namespace (`namespace: 'content.posts'`).
 */
const keysIn = (text: string) =>
  [
    ...code(text).matchAll(
      /(namespace:\s*|createMetadataGenerator\(\s*)?['"`]([a-z][A-Za-z]*(?:\.[A-Za-z0-9]+)+)['"`.]/g,
    ),
  ]
    .filter((match) => !match[1])
    .map((match) => match[2]!)
    .filter((key) => MODULE_NAMES.includes(key.split('.')[0]!))

describe('the messages the site shell hands the browser', () => {
  it('leaves out what only the server reads', async () => {
    const messages = await handed(await allMessages('en'))

    expect(messages).toBeTruthy()
    expect(at(messages, 'profile.authUI')).toBeUndefined()
    expect(at(messages, 'donation.ways')).toBeUndefined()
    expect(at(messages, 'content.feeds')).toBeUndefined()
    expect(at(messages, 'profile.auth')).toBeDefined()
    expect(JSON.stringify(messages).length).toBeLessThan(
      JSON.stringify(await allMessages('en')).length,
    )
  })

  it("keeps a site's own namespaces, which its own components may read", async () => {
    const messages = await handed(
      await allMessages('en', { site: { greeting: 'Hello' } }),
    )
    expect(at(messages, 'site.greeting')).toBe('Hello')
  })

  it('copes with a language that ships no `authUI`', async () => {
    const messages = await handed(await allMessages('fr'))
    expect(at(messages, 'profile.auth')).toBeDefined()
    expect(at(messages, 'profile.authUI')).toBeUndefined()
  })

  it('leaves no namespace out that a client component reads', async () => {
    const messages = await handed(await allMessages('en'))
    const all = await allMessages('en')
    const missing = new Set<string>()

    for (const file of sources.filter(isClient)) {
      // `useTranslations('a.b')` and every key below a module-level one.
      for (const [, namespace] of file.text.matchAll(
        /useTranslations\(['"]([^'"]+)['"]\)/g,
      )) {
        if (at(messages, namespace!) === undefined) missing.add(namespace!)
        for (const path of SERVER_ONLY) {
          const [module, rest] = path.split('.') as [string, string]
          if (
            namespace === module &&
            new RegExp(`\\(['"\`]${rest}[.'"\`]`).test(file.text)
          )
            missing.add(`${path} (${file.path})`)
        }
      }
    }
    // A key written out whole may reach a client component as data (a
    // navigation label, a badge, a search group), wherever it is written.
    for (const file of sources.filter(
      ({ path }) => !path.endsWith('omit-server-only-messages.ts'),
    ))
      for (const key of keysIn(file.text))
        if (at(all, key) !== undefined && at(messages, key) === undefined)
          missing.add(`${key} (${file.path})`)

    expect([...missing]).toEqual([])
  })
})

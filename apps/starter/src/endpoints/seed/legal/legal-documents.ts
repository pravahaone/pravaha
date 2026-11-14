import { readdir, readFile } from 'node:fs/promises'

import type { Payload, RequiredDataFromCollectionSlug } from 'payload'

import { legalBodyFromStarter } from '@pravahaone/payload-content'

/** The organization's name as the seed writes it, until set in the panel. */
export type SeedSite = {
  contactEmail: string
  name: string
  shortName: string
}

type LegalDocumentData = RequiredDataFromCollectionSlug<'legal-documents'>

/** One language's text of a seeded document. */
type SeededText = {
  body: LegalDocumentData['body']
  locale: string
  title: string
}

/**
 * A document the seed creates as a draft: its first locale's text, and the
 * other locales' texts to save over it.
 */
export type SeededLegalDocument = {
  data: LegalDocumentData
  locale: string
  translations: SeededText[]
}

/** The reserved types a starting text's file may be named for, every type but `other`; any other file is an `other` document under its own slug. */
const RESERVED = {
  cookies: true,
  privacy: true,
  terms: true,
} satisfies Record<Exclude<LegalDocumentData['type'], 'other'>, true>

const isReserved = (name: string): name is keyof typeof RESERVED =>
  Object.hasOwn(RESERVED, name)

/** This folder, where each language's starting texts sit in a folder named for it. */
const HERE = new URL('./', import.meta.url)

/** A starting text's title, its first line (`# Terms of Use`), and the rest as its body's Markdown. */
const split = (markdown: string): { body: string; title: string } => {
  const [first = '', ...rest] = markdown.split('\n')
  return { body: rest.join('\n'), title: first.replace(/^#\s+/, '').trim() }
}

/** The starting texts in one language's folder, by file name; none where the folder is missing. */
const textsIn = async (locale: string): Promise<Map<string, string>> => {
  const folder = new URL(`./${locale}/`, HERE)
  const names = await readdir(folder).catch(() => [])
  const texts = new Map<string, string>()
  for (const name of names.filter((file) => file.endsWith('.md')).sort()) {
    texts.set(
      name.slice(0, -'.md'.length),
      await readFile(new URL(name, folder), 'utf8'),
    )
  }
  return texts
}

/**
 * The legal documents a new site starts with, as drafts: each language's
 * starting texts are the Markdown files in this folder's folder of that
 * language (`en/privacy.md`), read for every language the site has, its
 * default first. A file named `terms`, `privacy` or `cookies` is that
 * document; any other is an `other` document under the file's name as its
 * slug. Each text opens with a placeholder and leaves the organization's
 * own details in brackets, so none can be published before someone has
 * made it the organization's; the seed's name and contact address are
 * filled. A feature's lines are kept only where it is switched on, and
 * the numbers a setting decides are filled from it.
 */
export const legalDocuments = async (
  payload: Payload,
  site: SeedSite,
): Promise<SeededLegalDocument[]> => {
  const own = new Map([
    ['contactEmail', site.contactEmail],
    ['siteName', site.name],
    ['siteShortName', site.shortName],
  ])
  const { localization } = payload.config
  const locales = localization
    ? [
        localization.defaultLocale,
        ...localization.localeCodes.filter(
          (code) => code !== localization.defaultLocale,
        ),
      ]
    : ['']
  const byLocale = await Promise.all(
    locales.map(async (locale) => [locale, await textsIn(locale)] as const),
  )
  const names = [...new Set(byLocale.flatMap(([, texts]) => [...texts.keys()]))]

  return Promise.all(
    names.map(async (name) => {
      const texts = await Promise.all(
        byLocale
          .filter(([, files]) => files.has(name))
          .map(async ([locale, files]): Promise<SeededText> => {
            const { body, title } = split(files.get(name)!)
            return {
              body: (await legalBodyFromStarter(
                payload,
                body,
                own,
              )) as LegalDocumentData['body'],
              locale,
              title,
            }
          }),
      )
      const [first, ...translations] = texts as [SeededText, ...SeededText[]]
      return {
        data: {
          _status: 'draft',
          body: first.body,
          effectiveDate: new Date().toISOString(),
          slug: name,
          title: first.title,
          type: isReserved(name) ? name : 'other',
          version: '1.0',
        },
        locale: first.locale,
        translations,
      }
    }),
  )
}

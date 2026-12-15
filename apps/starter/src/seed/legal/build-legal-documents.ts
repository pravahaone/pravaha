import { readdir, readFile } from 'node:fs/promises'

import type { Payload, RequiredDataFromCollectionSlug } from 'payload'

import { buildLegalBodyFromTemplate } from '@pravahaone/payload-content'

/** The organization's name as the seed writes it, until set in the panel. */
export type SeedSite = {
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

/**
 * The document types a starting text's file may be named for: every type but
 * `other`. Any other file is an `other` document under its own slug.
 */
const RESERVED = {
  cookies: true,
  privacy: true,
  terms: true,
} satisfies Record<Exclude<LegalDocumentData['type'], 'other'>, true>

const isReserved = (name: string): name is keyof typeof RESERVED =>
  Object.hasOwn(RESERVED, name)

/** This folder, which holds a folder of starting texts for each locale. */
const HERE = new URL('./', import.meta.url)

/**
 * Splits a starting text into its title, the first line (`# Terms of Use`),
 * and its body's Markdown, the rest.
 */
const split = (markdown: string): { body: string; title: string } => {
  const [first = '', ...rest] = markdown.split('\n')
  return { body: rest.join('\n'), title: first.replace(/^#\s+/, '').trim() }
}

/**
 * Reads the starting texts in one locale's folder, by file name; none where
 * the folder is missing.
 */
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
 * Builds the legal documents a new site starts with, as drafts, from the
 * Markdown files in this folder's locale folders (`en/privacy.md`), for
 * every locale the site has, the default first. A file named `terms`,
 * `privacy` or `cookies` is that type; any other is an `other` document with
 * the file's name as its slug.
 *
 * Each text opens with a placeholder and leaves the organization's own
 * details in brackets, so none can be published before someone has made it
 * the organization's. The site's name, the lines of each feature that is on
 * and the values a setting decides (the contact address among them) are
 * filled in.
 */
export const buildLegalDocuments = async (
  payload: Payload,
  site: SeedSite,
): Promise<SeededLegalDocument[]> => {
  const own = new Map([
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
              body: (await buildLegalBodyFromTemplate(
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

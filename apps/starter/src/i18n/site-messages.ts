/**
 * The site's own strings by locale, `messages/<locale>.json`, which
 * `src/i18n/request.ts` merges over the modules': a language the modules do
 * not ship, or one of their strings reworded. A key a file leaves out reads
 * the modules' string, in English where they do not ship the language.
 * `payload locales:check` holds the files to the modules' English.
 */
export const siteMessages: Record<string, () => Promise<{ default: object }>> =
  {
    // An example: a few of the search's strings, addressed as `usted`.
    es: () => import('../../messages/es.json'),
  }

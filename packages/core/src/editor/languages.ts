import { TextStateFeature } from '@payloadcms/richtext-lexical'

/**
 * A language a run of text may be marked in: the BCP 47 tag `lang` is set to,
 * and its name in the admin panel.
 */
export type MarkedLanguage = { name: string; value: string }

/**
 * The languages a run of rich text may be marked in, by default: none, so
 * the editor offers no mark. A site passes its own to `defaultEditor`.
 */
export const MARKED_LANGUAGES: readonly MarkedLanguage[] = []

/**
 * The text-state key a marked run keeps its language under:
 * `"$": { "lang": "<tag>" }`.
 */
const LANGUAGE_STATE = 'lang'

/**
 * Returns the inline language mark, Payload's own text state with one value
 * per marked language: an editor marks a run in another language inside the
 * page's prose and the site sets `lang` on it, which a screen reader's voice,
 * hyphenation and the `:lang()` font rules all use. In the editor a marked
 * run is underlined with dots.
 */
export const languageMarkFeature = (
  languages: readonly MarkedLanguage[] = MARKED_LANGUAGES,
) =>
  TextStateFeature({
    state: {
      [LANGUAGE_STATE]: Object.fromEntries(
        languages.map(({ name, value }) => [
          value,
          {
            css: {
              'text-decoration': 'underline dotted',
              'text-underline-offset': '0.2em',
            },
            label: name,
          },
        ]),
      ),
    },
  })

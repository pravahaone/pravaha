import { TextStateFeature } from '@payloadcms/richtext-lexical'

/** A language a run of text may be marked in: the BCP 47 tag `lang` is set to, and its name in the panel. */
export type MarkedLanguage = { name: string; value: string }

/**
 * The languages content is written with inside English and the site's
 * other languages: what a run of rich text, a name
 * in its own script or a quote's original may be marked in, unless the
 * site says otherwise.
 */
export const MARKED_LANGUAGES: readonly MarkedLanguage[] = [
  { name: 'Sanskrit', value: 'sa' },
  { name: 'Hindi', value: 'hi' },
  { name: 'Bengali', value: 'bn' },
  { name: 'Spanish', value: 'es' },
  { name: 'French', value: 'fr' },
]

/** The text-state key a marked run keeps its language under: `"$": { "lang": "bn" }`. */
const LANGUAGE_STATE = 'lang'

/**
 * The inline language mark: Payload's own text
 * state, one value per marked language, so an editor marks a run of Bengali
 * or Sanskrit inside English prose and the site sets `lang` on it: the
 * attribute a screen reader's voice, hyphenation and the `:lang()` font
 * rules all key on. In the editor a marked run is underlined with dots.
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

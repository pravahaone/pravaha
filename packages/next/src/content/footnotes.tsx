import type { DefaultNodeTypes } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  RichText as ConvertRichText,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'

import { getFootnoteIds, type Footnote } from '@pravahaone/payload-content/lib'

import {
  FOOTNOTES_HEADING_ID,
  FootnoteBackLink,
  FootnotesSection,
} from './footnotes-text'
import { inlineConverters } from './inline-rich-text'

/** A footnote's number in the text, which leads to its note. */
export function FootnoteReference({ number }: { number: number }) {
  const ids = getFootnoteIds(number)
  return (
    <sup>
      <a
        aria-describedby={FOOTNOTES_HEADING_ID}
        className="scroll-mt-24 px-0.5 no-underline hover:underline"
        href={`#${ids.note}`}
        id={ids.reference}
        role="doc-noteref"
      >
        {number}
      </a>
    </sup>
  )
}

/** Returns a note's converters: the link back ends its last paragraph. */
const noteConverters =
  (number: number): JSXConvertersFunction<DefaultNodeTypes> =>
  (args) => ({
    ...inlineConverters(args),
    paragraph: ({ childIndex, node, nodesToJSX, parent }) => {
      const { children } = parent as unknown as { children: unknown[] }
      return (
        <p>
          {nodesToJSX({ nodes: node.children })}
          {childIndex === children.length - 1 && (
            <FootnoteBackLink number={number} />
          )}
        </p>
      )
    },
  })

/**
 * The notes of a text under their heading, each with a link back to its
 * reference; nothing where there is none. `RichText` draws it after its own
 * text. A page of several texts passes them all through `numberFootnotes`
 * once and draws this after the last, with the footnotes that returns.
 */
export function Footnotes({ footnotes }: { footnotes: readonly Footnote[] }) {
  if (footnotes.length === 0) return null
  return (
    <FootnotesSection>
      <ol className="mt-3 list-decimal space-y-2 ps-6">
        {footnotes.map(({ note, number }) => (
          <li
            className="scroll-mt-24 ps-1"
            id={getFootnoteIds(number).note}
            key={number}
          >
            <ConvertRichText
              className="space-y-2 [&_a:not([role])]:underline [&_a:not([role])]:underline-offset-4"
              converters={noteConverters(number)}
              data={note as SerializedEditorState}
            />
          </li>
        ))}
      </ol>
    </FootnotesSection>
  )
}

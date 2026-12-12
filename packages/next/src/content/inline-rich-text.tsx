import { cn } from 'cn'

import type { DefaultNodeTypes } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  RichText as ConvertRichText,
  type JSXConverters,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'

import { CMSLink, type LinkReference } from './link'

/**
 * The link converters: links render through `CMSLink` rather than the
 * library's `<a>`, since every route lives under the locale segment and
 * `CMSLink` prefixes an internal href with the current locale, so a link in
 * rich text lands on the page directly instead of through the proxy's
 * redirect.
 */
const linkConverters: Pick<
  JSXConverters<DefaultNodeTypes>,
  'autolink' | 'link'
> = {
  autolink: ({ node, nodesToJSX }) => (
    <CMSLink
      appearance="inline"
      newTab={node.fields.newTab}
      url={node.fields.url}
    >
      {nodesToJSX({ nodes: node.children })}
    </CMSLink>
  ),
  // A link to a document is addressed as every other link to one is, by
  // the collection the site named.
  link: ({ node, nodesToJSX }) => (
    <CMSLink
      appearance="inline"
      newTab={node.fields.newTab}
      reference={
        node.fields.linkType === 'internal'
          ? (node.fields.doc as LinkReference)
          : undefined
      }
      type={node.fields.linkType === 'internal' ? 'reference' : 'custom'}
      url={node.fields.url ?? ''}
    >
      {nodesToJSX({ nodes: node.children })}
    </CMSLink>
  ),
}

/**
 * Returns the library's converters with the site's links, and a text run
 * carrying `lang` where Payload's text state marks its language
 * (`"$": { "lang": "bn" }`): all a notice needs, and what `RichText` adds
 * its headings and blocks to.
 */
export const inlineConverters: JSXConvertersFunction<DefaultNodeTypes> = ({
  defaultConverters,
}) => ({
  ...defaultConverters,
  text: (args) => {
    const drawn =
      typeof defaultConverters.text === 'function'
        ? defaultConverters.text(args)
        : args.node.text
    const lang = (args.node as { $?: { lang?: unknown } }).$?.lang
    return typeof lang === 'string' && lang ? (
      <span dir="auto" lang={lang}>
        {drawn}
      </span>
    ) : (
      drawn
    )
  },
  ...linkConverters,
})

/**
 * A rich text of paragraphs, bold, italic and links, a header notice's,
 * drawn without the blocks, uploads and headings `RichText` carries: a
 * client component that shows one ships none of them.
 */
export function InlineRichText({
  className,
  data,
}: {
  className?: string
  data: SerializedEditorState
}) {
  return (
    <ConvertRichText
      className={cn('payload-richtext', className)}
      converters={inlineConverters}
      data={data}
    />
  )
}

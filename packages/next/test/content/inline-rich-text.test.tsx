import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { InlineRichText } from '../../src/content/inline-rich-text'

const text = (value: string, marks: object = {}) => ({
  format: 0,
  text: value,
  type: 'text',
  version: 1,
  ...marks,
})
const paragraph = (...children: object[]) => ({
  children,
  direction: null,
  format: '',
  indent: 0,
  type: 'paragraph',
  version: 1,
})
const body = (...children: object[]) => ({
  root: {
    children,
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})

describe('InlineRichText', () => {
  it('draws a notice with its marked language and its link, as RichText would', () => {
    const html = renderToStaticMarkup(
      <InlineRichText
        className="text-sm"
        data={
          body(
            paragraph(
              text('Closed today. '),
              text('আজ বন্ধ', { $: { lang: 'bn' } }),
              {
                children: [text('Read more')],
                direction: null,
                fields: {
                  linkType: 'custom',
                  newTab: false,
                  url: 'https://example.org/closure',
                },
                format: '',
                indent: 0,
                type: 'link',
                version: 3,
              },
            ),
          ) as never
        }
      />,
    )
    expect(html).toMatch(/^<div class="payload-richtext text-sm">/)
    expect(html).toContain('<span dir="auto" lang="bn">আজ বন্ধ</span>')
    expect(html).toMatch(/<a [^>]*href="https:\/\/example.org\/closure"/)
    expect(html).toContain('Read more</a>')
  })

  it('keeps the words of a link to a document the reader may not open', () => {
    const html = renderToStaticMarkup(
      <InlineRichText
        data={
          body(
            paragraph(
              text('Join our '),
              {
                children: [text('retreat')],
                direction: null,
                fields: {
                  doc: { relationTo: 'pages', value: 'an-id' },
                  linkType: 'internal',
                  newTab: false,
                },
                format: '',
                indent: 0,
                type: 'link',
                version: 3,
              },
              text(' this year'),
            ),
          ) as never
        }
      />,
    )
    expect(html).toContain('Join our retreat this year')
  })
})

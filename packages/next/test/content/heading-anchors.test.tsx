import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RichText } from '../../src/content/rich-text'

const text = (value: string) => ({
  format: 0,
  text: value,
  type: 'text',
  version: 1,
})
const heading = (tag: string, value: string) => ({
  children: [text(value)],
  direction: null,
  format: '',
  indent: 0,
  tag,
  type: 'heading',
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

describe('RichText headings', () => {
  it('renders each heading with the anchor derived from its text, one allocator per body', () => {
    const html = renderToStaticMarkup(
      <RichText
        data={
          body(
            heading('h2', 'Opening Words'),
            heading('h3', 'Notes'),
            heading('h3', 'Notes'),
          ) as never
        }
        enableGutter={false}
      />,
    )
    expect(html).toContain('<h2 id="opening-words">Opening Words</h2>')
    expect(html).toContain('<h3 id="notes">Notes</h3>')
    expect(html).toContain('<h3 id="notes-2">Notes</h3>')
    // A second rendering starts its count afresh.
    expect(
      renderToStaticMarkup(
        <RichText data={body(heading('h2', 'Notes')) as never} />,
      ),
    ).toContain('<h2 id="notes">Notes</h2>')
  })

  it('reads a heading split over marks, a link and a line break as the ePub and the table of contents do', () => {
    const mixed = {
      children: [
        { format: 0, text: ' Chapter ', type: 'text', version: 1 },
        { format: 1, text: 'One', type: 'text', version: 1 },
        {
          children: [{ format: 0, text: ': the', type: 'text', version: 1 }],
          fields: { linkType: 'custom', url: 'https://example.com' },
          type: 'link',
          version: 1,
        },
        { type: 'linebreak', version: 1 },
        { format: 2, text: ' Start ', type: 'text', version: 1 },
      ],
      direction: null,
      format: '',
      indent: 0,
      tag: 'h2',
      type: 'heading',
      version: 1,
    }
    expect(
      renderToStaticMarkup(<RichText data={body(mixed) as never} />),
    ).toContain('<h2 id="chapter-one-the-start">')
  })
})

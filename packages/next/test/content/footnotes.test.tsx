import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { numberFootnotes } from '@pravahaone/payload-content/lib'
import { getContentMessages } from '@pravahaone/payload-content/messages'

import { Footnotes, RichText } from '../../src/content'

const en = (await getContentMessages('en')) as AbstractIntlMessages

const text = (value: string) => ({
  format: 0,
  text: value,
  type: 'text',
  version: 1,
})
const body = (...children: object[]) => ({
  root: {
    children: [
      {
        children,
        direction: null,
        format: '',
        indent: 0,
        type: 'paragraph',
        version: 1,
      },
    ],
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})
const footnote = (words: string) => ({
  fields: { blockType: 'footnote', id: words, note: body(text(words)) },
  type: 'inlineBlock',
  version: 1,
})
const render = (children: React.ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {children}
    </NextIntlClientProvider>,
  )

describe('footnotes', () => {
  it('follow a text that has them, each linked with its reference both ways', () => {
    const html = render(
      <RichText
        data={body(text('One'), footnote('A source'), text('.')) as never}
      />,
    )
    expect(html).toMatch(/One<sup><a [^>]*href="#fn\.1"[^>]*id="fnref\.1"/)
    expect(html).toMatch(
      /<li [^>]*id="fn\.1".*A source<a aria-label="Back to reference 1"[^>]*href="#fnref\.1"/,
    )
    expect(html).toContain('>Notes</h2>')
  })

  it('leave a text without them as it was', () => {
    const html = render(<RichText data={body(text('One')) as never} />)
    expect(html).not.toContain('<section')
    expect(html).not.toContain('<ol')
  })

  it('show nothing of one that has no note', () => {
    const empty = {
      fields: { blockType: 'footnote', id: 'n' },
      type: 'inlineBlock',
      version: 1,
    }
    const html = render(
      <RichText data={body(text('One'), empty, text('.')) as never} />,
    )
    expect(html).toBe(
      render(<RichText data={body(text('One'), text('.')) as never} />),
    )
  })

  it('stand once, at the end, on a page that numbers its texts together', () => {
    const { footnotes, value } = numberFootnotes([
      body(text('One'), footnote('First')),
      body(text('Two'), footnote('Second')),
    ])
    const html = render(
      <>
        {value.map((data, index) => (
          <RichText data={data as never} key={index} />
        ))}
        <Footnotes footnotes={footnotes} />
      </>,
    )
    expect(html.match(/<section/g)).toHaveLength(1)
    expect(html).toMatch(/id="fnref\.1".*id="fnref\.2".*id="fn\.1".*id="fn\.2"/)
  })
})

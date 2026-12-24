import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { addHeadingAnchors } from '../../src/content/add-heading-anchors'
import { RichText } from '../../src/content/rich-text'

const heading = (value: string, tag = 'h2') => ({
  children: [{ format: 0, text: value, type: 'text', version: 1 }],
  direction: null,
  format: '',
  indent: 0,
  tag,
  type: 'heading',
  version: 1,
})
const banner = (...children: object[]) => ({
  fields: { blockType: 'banner', content: text(...children), style: 'info' },
  format: '',
  type: 'block',
  version: 2,
})
const text = (...children: object[]) => ({
  root: {
    children,
    direction: null,
    format: '',
    indent: 0,
    type: 'root',
    version: 1,
  },
})

/** The ids of the headings in each text, as `RichText` draws them. */
const idsOf = (...texts: unknown[]) =>
  texts.map((data) =>
    [
      ...renderToStaticMarkup(<RichText data={data as never} />).matchAll(
        /<h\d id="([^"]*)"/g,
      ),
    ].map(([, id]) => id),
  )

describe('the headings of a page', () => {
  it('have one anchor each across its texts, in the order of the page', () => {
    const page = addHeadingAnchors({
      hero: { richText: text(heading('স্বাগতম', 'h1')) },
      layout: [
        {
          blockType: 'content',
          columns: [
            { richText: text(heading('সময়'), heading('Notes')) },
            { richText: text(heading('Notes')) },
          ],
        },
        { blockType: 'cta', richText: text(heading('যোগাযোগ')) },
      ],
    })
    const [content, cta] = page.layout as unknown as [
      { columns: { richText: unknown }[] },
      { richText: unknown },
    ]
    expect(
      idsOf(
        page.hero.richText,
        ...content.columns.map(({ richText }) => richText),
        cta.richText,
      ),
    ).toEqual([
      ['heading-1'],
      ['heading-2', 'notes'],
      ['notes-2'],
      ['heading-5'],
    ])
  })

  it('leave the document read as it was', () => {
    const page = { layout: [{ richText: text(heading('Notes')) }] }
    const before = structuredClone(page)
    addHeadingAnchors(page)
    expect(page).toEqual(before)
  })

  it('count none of a document the page links to, and those of its form', () => {
    const page = addHeadingAnchors({
      layout: [
        {
          blockType: 'cta',
          links: [
            {
              link: {
                reference: {
                  relationTo: 'pages',
                  value: {
                    hero: { richText: text(heading('Notes')) },
                    updatedAt: '2027-01-01T00:00:00.000Z',
                  },
                },
              },
            },
          ],
          richText: text(heading('Notes')),
        },
        {
          blockType: 'formBlock',
          form: {
            confirmationMessage: text(heading('Notes')),
            updatedAt: '2027-01-01T00:00:00.000Z',
          },
        },
      ],
    })
    const [cta, form] = page.layout as unknown as [
      { richText: unknown },
      { form: { confirmationMessage: unknown } },
    ]
    expect(idsOf(cta.richText, form.form.confirmationMessage)).toEqual([
      ['notes'],
      ['notes-2'],
    ])
  })

  it('keep the anchors of a text’s own headings, ahead of those in its blocks', () => {
    // A publication's contents and its ePub count the text's own alone.
    expect(
      idsOf(text(banner(heading('Notes', 'h3')), heading('Notes'))),
    ).toEqual([['notes-2', 'notes']])
  })
})

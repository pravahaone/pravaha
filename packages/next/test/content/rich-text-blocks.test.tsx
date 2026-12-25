import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { RichText } from '../../src/content/rich-text'

const block = (fields: Record<string, unknown>) => ({
  fields: { id: 'a1', ...fields },
  format: '',
  type: 'block',
  version: 2,
})

const draw = async (children: unknown[]) =>
  renderToStaticMarkup(
    <NextIntlClientProvider
      locale="en"
      messages={(await getContentMessages('en')) as never}
      timeZone="UTC"
    >
      <RichText
        data={
          {
            root: {
              children,
              direction: 'ltr',
              format: '',
              indent: 0,
              type: 'root',
              version: 1,
            },
          } as never
        }
      />
    </NextIntlClientProvider>,
  )

describe('a block set in rich text', () => {
  it('is kept out of the text’s typography, which styles what was typed', async () => {
    const html = await draw([
      block({ blockType: 'quote', text: 'Begin where you are.' }),
    ])
    expect(html).toMatch(/<div class="[^"]*\bprose\b[^"]*">/)
    expect(html).toMatch(/<figure class="[^"]*\bnot-prose\b[^"]*">/)
  })

  it('keeps its space, and its buttons their look, where it is a call to action', async () => {
    const html = await draw([
      block({
        blockType: 'cta',
        links: [{ link: { label: 'Give', type: 'custom', url: '/donation' } }],
      }),
    ])
    expect(html).toMatch(/<div class="col-start-2 my-8">/)
    expect(html).toMatch(/<div class="[^"]*\bnot-prose\b[^"]*"><a /)
  })
})

const paragraph = (text: string) => ({
  children: [
    { detail: 0, format: 0, mode: 'normal', style: '', text, type: 'text' },
  ],
  direction: 'ltr',
  format: '',
  indent: 0,
  type: 'paragraph',
  version: 1,
})

/** A photograph from the media library, with the sizes Payload cut of it. */
const photograph = {
  alt: 'The group at the gate',
  caption: {
    root: {
      children: [paragraph('All of us, at the gate.')],
      direction: 'ltr',
      format: '',
      indent: 0,
      type: 'root',
      version: 1,
    },
  },
  filename: 'group.jpg',
  height: 683,
  id: 7,
  mimeType: 'image/jpeg',
  updatedAt: '2026-01-01T00:00:00.000Z',
  url: '/api/media/file/group.jpg',
  variants: {
    small: {
      filename: 'group-600x400.jpg',
      filesize: 1,
      height: 400,
      mimeType: 'image/jpeg',
      url: '/api/media/file/group-600x400.jpg',
      width: 600,
    },
    square: {
      filename: 'group-500x500.jpg',
      filesize: 1,
      height: 500,
      mimeType: 'image/jpeg',
      url: '/api/media/file/group-500x500.jpg',
      width: 500,
    },
  },
  width: 1024,
}

describe('a picture set in rich text', () => {
  const upload = {
    fields: null,
    format: '',
    id: 'u1',
    relationTo: 'media',
    type: 'upload',
    value: photograph,
    version: 3,
  }

  it('is never offered as its square cut, at any width', async () => {
    const html = await draw([paragraph('Before.'), upload])
    expect(html).toContain('group.jpg')
    expect(html).not.toContain('group-500x500.jpg')
  })

  it('shows its caption under it', async () => {
    const html = await draw([upload])
    expect(html).toContain('All of us, at the gate.')
  })
})

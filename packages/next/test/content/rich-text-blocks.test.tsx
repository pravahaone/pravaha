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
})

import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getContentMessages } from '@pravahaone/payload-content/messages'

import { CodeBlock } from '../../src/content/blocks/code/code-block'

const draw = async (code: string) =>
  renderToStaticMarkup(
    <NextIntlClientProvider
      locale="en"
      messages={(await getContentMessages('en')) as never}
      timeZone="UTC"
    >
      <CodeBlock blockType="code" code={code} language="js" />
    </NextIntlClientProvider>,
  )

describe('a code block', () => {
  it('renders without a client boundary: each line numbered, its tokens highlighted, a copy button', async () => {
    const html = await draw('const a = 1\nconst b = 2')
    expect(html.match(/table-row/g)).toHaveLength(2)
    expect(html).toContain('token keyword')
    expect(html).toContain('<button')
    expect(html).toContain('>Copy</span>')
  })

  it('draws a single line as one numbered row', async () => {
    expect((await draw('const a = 1')).match(/table-row/g)).toHaveLength(1)
  })

  it('draws nothing for empty code', async () => {
    expect(await draw('')).not.toContain('<pre')
  })
})

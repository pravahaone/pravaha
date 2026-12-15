import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getSaying, type Saying } from '@pravahaone/payload-content/lib'
import { getContentMessages } from '@pravahaone/payload-content/messages'

import { QuoteView } from '../../src/content/blocks/quote'

const draw = async (saying: Saying, locale: string) =>
  renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={(await getContentMessages(locale as never)) as never}
      timeZone="UTC"
    >
      <QuoteView saying={saying} />
    </NextIntlClientProvider>,
  )

const saying: Saying = {
  original: { lang: 'bn', text: 'একসঙ্গে কাজ করলে কাজ সহজ হয়' },
  speaker: { href: '/biographies/mira-okafor', name: 'Mira Okafor' },
  text: 'Working together makes the work easier.',
  translator: 'Our translation',
  transliteration: 'Eksonge kaj korle kaj sohoj hoy',
  work: 'The Allotment Year',
}

describe('a quote with its original', () => {
  it('leads with the reader’s language, the original beneath with its language, and the transliteration folded away', async () => {
    const html = await draw(saying, 'en')
    expect(html).toContain('<p>Working together makes the work easier.</p>')
    expect(html).toMatch(
      /<p[^>]*dir="auto" lang="bn"[^>]*>একসঙ্গে কাজ করলে কাজ সহজ হয়<\/p>/,
    )
    expect(html).toContain(
      '<summary class="cursor-pointer">Read it aloud</summary>',
    )
    expect(html).toContain('Translation: Our translation')
    expect(html).toContain('The Allotment Year')
  })

  it('shows the original alone to a reader of its language', async () => {
    const html = await draw(saying, 'bn')
    expect(html).toMatch(
      /<p dir="auto" lang="bn">একসঙ্গে কাজ করলে কাজ সহজ হয়<\/p>/,
    )
    expect(html).not.toContain('Working together')
    expect(html).not.toContain('Our translation')
  })

  it('takes the words typed in a block, or the record it picked as far as it was read', () => {
    expect(
      getSaying({
        attribution: 'The Daybook',
        text: 'Begin where you are.',
      } as never),
    ).toEqual({
      attribution: 'The Daybook',
      text: 'Begin where you are.',
    })
    expect(
      getSaying({
        quote: {
          original: 'जहाँ हो, वहीं से शुरू करो',
          originalLanguage: 'hi',
          speaker: 7,
          text: 'Begin where you are.',
        },
      } as never),
    ).toEqual({
      original: { lang: 'hi', text: 'जहाँ हो, वहीं से शुरू करो' },
      text: 'Begin where you are.',
    })
    // Read two levels deep: who said it, with their portrait.
    expect(
      getSaying({
        quote: {
          speaker: {
            name: 'Elin Hart',
            portrait: { alt: 'Elin Hart', id: 3 },
          },
          text: 'Begin where you are.',
        },
      } as never)?.speaker,
    ).toEqual({
      name: 'Elin Hart',
      portrait: { alt: 'Elin Hart', id: 3 },
    })
    // Picked, and not read past its id: nothing to draw.
    expect(getSaying({ quote: 7, text: 'ignored' } as never)).toBeUndefined()
  })
})

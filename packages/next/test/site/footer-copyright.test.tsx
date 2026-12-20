import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SiteFooter } from '../../src/content/site/footer'

/** The text of the footer's last line, as a reader has it. */
const copyright = (siteName?: string) => {
  const html = renderToStaticMarkup(
    <SiteFooter data={{} as never} locale="en" siteName={siteName} />,
  )
  return /<p>([^<]*)<\/p>(?:<\/div>)*<\/footer>$/.exec(html)?.[1]
}

describe("the footer's copyright line", () => {
  const year = new Date().getFullYear()

  it('names the site and ends the sentence', () => {
    expect(copyright('Example Organization')).toBe(
      `© ${year} Example Organization.`,
    )
  })

  it('is the year alone on a site that has no name yet', () => {
    expect(copyright()).toBe(`© ${year}`)
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { BylineNames } from '../../src/content/byline-names'

describe('a byline’s names', () => {
  it('read as one phrase in the page’s language, a name with an address a link', () => {
    const links = [
      { href: '/es/people/ana-ortiz', name: 'Ana Ortiz' },
      { name: 'Guest Writer' },
      { href: 'https://example.org/lee', name: 'Lee Park' },
    ]
    const html = renderToStaticMarkup(<BylineNames links={links} locale="es" />)
    expect(html).toBe(
      '<a class="underline underline-offset-4" href="/es/people/ana-ortiz">Ana Ortiz</a>, Guest Writer y <a class="underline underline-offset-4" href="https://example.org/lee">Lee Park</a>',
    )
  })
})

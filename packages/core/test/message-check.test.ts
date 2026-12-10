import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { messageDirFindings, messageFindings } from '../src/cli/message-check'

const FIXTURE = fileURLToPath(
  new URL('./fixtures/message-check', import.meta.url),
)

describe('a message directory', () => {
  it('holds each language present to English, whichever they are', () => {
    // `es.json` passes; `de.json`, a third language, fails each rule once.
    expect(messageDirFindings(FIXTURE)).toEqual([
      'de.json: missing shop.basket',
      'de.json: shop.greeting arguments differ from English (missing name) (extra nom)',
      'de.json: shop.color is not in English',
      'de.json: shop.title is the English text',
    ])
  })
})

describe('one language against English', () => {
  const english = { a: 'Sent to {email}', b: 'Hello', c: 'Bye' }

  it('lists a key neither the file nor the packages have', () => {
    expect(messageFindings(english, { a: 'Enviado a {email}' })).toEqual([
      'missing b',
      'missing c',
    ])
    expect(
      messageFindings(
        english,
        { a: 'Enviado a {email}' },
        { shipped: { b: 'Hola', c: 'Adiós' } },
      ),
    ).toEqual([])
  })

  it('lets a key English lacks stand under an open prefix', () => {
    expect(
      messageFindings(
        english,
        { a: 'A {email}', b: 'B', c: 'C', d: { e: 'E' } },
        { open: ['d.'] },
      ),
    ).toEqual([])
  })

  it('lists a message that does not compile', () => {
    expect(messageFindings({ a: 'x' }, { a: 'Enviado a {email' })[0]).toMatch(
      /^a does not compile/,
    )
  })
})

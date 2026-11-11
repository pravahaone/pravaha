import { describe, expect, it } from 'vitest'

import { matchPayloadLanguage } from '../../src/views/shared/site'

describe("a page's language as Payload knows it", () => {
  const supported = ['bn-IN', 'en', 'es', 'fr']

  it('is the locale where the site enables it', () => {
    expect(matchPayloadLanguage(supported, 'es')).toBe('es')
  })

  it('is the enabled code the locale is the base of', () => {
    expect(matchPayloadLanguage(supported, 'bn')).toBe('bn-IN')
  })

  it('is the locale as it is where Payload has no code for it', () => {
    expect(matchPayloadLanguage(supported, 'hi')).toBe('hi')
    expect(matchPayloadLanguage([], 'en')).toBe('en')
  })
})

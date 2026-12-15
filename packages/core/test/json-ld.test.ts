import { describe, expect, it } from 'vitest'

import { serializeJsonLd } from '../src/lib'

describe('serializeJsonLd', () => {
  it('escapes a closing tag inside a value', () => {
    expect(serializeJsonLd({ name: '</script><b>' })).toBe(
      '{"name":"\\u003c/script>\\u003cb>"}',
    )
  })
})

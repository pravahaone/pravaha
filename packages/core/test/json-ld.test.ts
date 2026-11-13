import { describe, expect, it } from 'vitest'

import { jsonLdScript } from '../src/lib'

describe('jsonLdScript', () => {
  it('escapes a closing tag inside a value', () => {
    expect(jsonLdScript({ name: '</script><b>' })).toBe(
      '{"name":"\\u003c/script>\\u003cb>"}',
    )
  })
})

import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'

import { escapeMdxText, readKeyComments } from '../scripts/lib/mdx-text.mjs'

describe('readKeyComments', () => {
  it('ends a description at its first block tag', () => {
    const source = `const schema = z.strictObject({
  /**
   * Which crawlers to turn away.
   * @default { a: 1 }
   */
  crawlers: z._default(z.object({}), { a: 1 }),
  /**
   * The defaults, on lines of their own.
   * @default
   * { roles: {} }
   * @see https://payloadcms.com/docs
   */
  access: z._default(z.object({}), {}),
})`
    assert.deepEqual(readKeyComments(source).get('crawlers'), [
      'Which crawlers to turn away.',
    ])
    assert.deepEqual(readKeyComments(source).get('access'), [
      'The defaults, on lines of their own.',
    ])
  })

  it('keeps a key described twice in source order', () => {
    const source = `/** The first. */
  palette: a,
  /** The second. */
  palette: b,`
    assert.deepEqual(readKeyComments(source).get('palette'), [
      'The first.',
      'The second.',
    ])
  })
})

describe('escapeMdxText', () => {
  it('escapes braces and angle brackets in prose', () => {
    assert.equal(
      escapeMdxText('Takes { a: 1 } and a <value> where 1 < 2'),
      'Takes \\{ a: 1 \\} and a \\<value\\> where 1 \\< 2',
    )
  })

  it('leaves a code span as written', () => {
    assert.equal(
      escapeMdxText("Selects `[data-palette='<value>']` or `{ a: 1 }`, not {b}"),
      "Selects `[data-palette='<value>']` or `{ a: 1 }`, not \\{b\\}",
    )
  })
})

import { describe, expect, it } from 'vitest'

import { grantsOf, idsOf } from '../src/access'

describe("a grant's locations, read as ids", () => {
  it('keeps each id once as text, sorted, and leaves out anything that is no id', () => {
    expect(idsOf([{ id: 'b' }, 'a', {}, null, 3, { id: 2 }])).toEqual([
      '2',
      '3',
      'a',
      'b',
    ])
    expect(idsOf(undefined)).toEqual([])
  })

  it("reads a document's grants, and none where it has none", () => {
    expect(grantsOf({ grants: [{ role: 'core:superuser' }] })).toEqual([
      { role: 'core:superuser' },
    ])
    expect(grantsOf(null)).toEqual([])
  })
})

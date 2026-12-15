import { describe, expect, it } from 'vitest'

import { getGrants, getIds } from '../src/access'

describe("a grant's locations, read as ids", () => {
  it('keeps each id once as text, sorted, and leaves out anything that is no id', () => {
    expect(getIds([{ id: 'b' }, 'a', {}, null, 3, { id: 2 }])).toEqual([
      '2',
      '3',
      'a',
      'b',
    ])
    expect(getIds(undefined)).toEqual([])
  })

  it("reads a document's grants, and none where it has none", () => {
    expect(getGrants({ grants: [{ role: 'core:superuser' }] })).toEqual([
      { role: 'core:superuser' },
    ])
    expect(getGrants(null)).toEqual([])
  })
})

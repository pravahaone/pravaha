import { describe, expect, it } from 'vitest'

import { isPopulated, getVariantTypeId } from '../../src/store/is-populated'

describe('a relationship as the store pages read it', () => {
  it('is populated when it is the document, not its id', () => {
    expect(isPopulated({ id: 7 })).toBe(true)
    expect(isPopulated(7)).toBe(false)
    expect(isPopulated('7')).toBe(false)
    expect(isPopulated(null)).toBe(false)
    expect(isPopulated(undefined)).toBe(false)
  })

  it("gives an option's type id as a string, populated or not", () => {
    expect(getVariantTypeId({ variantType: { id: 3 } } as never)).toBe('3')
    expect(getVariantTypeId({ variantType: 'size' } as never)).toBe('size')
  })
})

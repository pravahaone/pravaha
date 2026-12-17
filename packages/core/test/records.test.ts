import { describe, expect, it } from 'vitest'

import { PRAVAHA_RECORDS } from '../src/plugin/records'

describe('the records a person holds by their address', () => {
  it("include the store's checkouts, which a guest makes with customer: null and customerEmail", () => {
    const by = (collection: string) =>
      PRAVAHA_RECORDS.find((row) => row.collection === collection)
    // Control: a guest's order is linked once its address is an account's.
    expect(by('orders')).toEqual({
      collection: 'orders',
      email: 'customerEmail',
      link: 'customer',
    })
    // A guest's checkout has no customer and the guest's address; once
    // linked, the store's erasure step, which deletes unfinished checkouts
    // by `customer`, finds it.
    expect(by('transactions')).toEqual({
      collection: 'transactions',
      email: 'customerEmail',
      link: 'customer',
    })
  })
})

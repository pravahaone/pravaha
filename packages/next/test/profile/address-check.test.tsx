import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { validateAddress, type AddressCheck } from '@pravahaone/core/react'

import {
  AddressCheckProvider,
  useAddressCheck,
} from '../../src/profile/account/address-check'

/** A site's own check, which confirms every address. */
const standIn: AddressCheck = async () => ({ status: 'confirmed' })

/** Says which check the address form would ask. */
const Probe = () => {
  const check = useAddressCheck()
  return (
    <p>
      {check === standIn
        ? 'own'
        : check === validateAddress
          ? 'google'
          : 'other'}
    </p>
  )
}

describe("the account's address check", () => {
  it("is Google's where the site mounts none of its own", () => {
    expect(renderToStaticMarkup(<Probe />)).toBe('<p>google</p>')
  })

  it("is the site's own under its provider", () => {
    expect(
      renderToStaticMarkup(
        <AddressCheckProvider check={standIn}>
          <Probe />
        </AddressCheckProvider>,
      ),
    ).toBe('<p>own</p>')
  })
})

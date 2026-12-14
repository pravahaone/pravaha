import type { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { useForm, type Control } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { contentMessages } from '@pravahaone/payload-content/messages'
import { profileMessages } from '@pravahaone/payload-profile/messages'

import { Country } from '../../src/content/blocks/form/country-field'
import { State } from '../../src/content/blocks/form/state-field'
import {
  emptyPostalAddress,
  PostalAddressFields,
} from '../../src/profile/account/postal-address-fields'

const site = vi.hoisted(() => ({ defaultCountry: 'US' }))
vi.mock('@pravahaone/payload-content/client/react', () => ({
  useSite: () => site,
}))

const messages = {
  ...((await contentMessages('en')) as object),
  ...((await profileMessages('en')) as object),
}

const draw = (node: ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider
      locale="en"
      messages={messages as never}
      timeZone="UTC"
    >
      {node}
    </NextIntlClientProvider>,
  )

/** The autocomplete tokens on the page's inputs, in order. */
const tokensOf = (html: string) =>
  [...html.matchAll(/<input[^>]*\sautoComplete="([^"]+)"/gi)].map(
    ([, token]) => token,
  )

const FormBlock = ({ country }: { country: boolean }) => {
  const { control, formState } = useForm()
  const shared = {
    control: control as Control,
    errors: formState.errors,
  }
  return (
    <>
      {country && (
        <Country
          {...shared}
          blockType="country"
          name="country"
          label="Country"
        />
      )}
      <State
        {...shared}
        blockType="state"
        form={{ fields: [] } as never}
        label="State"
        name="state"
      />
    </>
  )
}

describe('the address controls a browser can fill', () => {
  it('give the account’s address form its country and its listed state', () => {
    const html = draw(
      <PostalAddressFields
        idPrefix="address"
        locale="en"
        value={emptyPostalAddress('US')}
        onChange={() => {}}
      />,
    )
    expect(tokensOf(html)).toEqual(
      expect.arrayContaining(['country', 'address-level1', 'postal-code']),
    )
  })

  it('give the line below the city its token, only where the country has one', () => {
    // A combobox's visible input is `off`; its hidden one has the token.
    const form = (country: string) =>
      tokensOf(
        draw(
          <PostalAddressFields
            idPrefix="address"
            locale="en"
            value={emptyPostalAddress(country)}
            onChange={() => {}}
          />,
        ),
      ).filter((token) => token !== 'off')
    expect(form('BR')).toEqual([
      'country',
      'address-line1',
      'address-line2',
      'address-level3',
      'address-level2',
      'address-level1',
      'postal-code',
    ])
    expect(form('US')).not.toContain('address-level3')
  })

  it('give the form block’s country and state theirs, listed or written', () => {
    site.defaultCountry = 'US'
    expect(tokensOf(draw(<FormBlock country />))).toEqual(
      expect.arrayContaining(['country', 'address-level1']),
    )
    site.defaultCountry = 'HN'
    expect(tokensOf(draw(<FormBlock country={false} />))).toEqual([
      'address-level1',
    ])
  })
})

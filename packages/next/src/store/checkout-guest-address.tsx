'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { defaultCountries } from '@payloadcms/plugin-ecommerce/client/react'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  PostalAddressFields,
  postalAddressForEdit,
  postalAddressForSave,
  postalAddressLine,
  postalAddressProblems,
  problemsAfterEdit,
  type PostalAddressProblems,
} from '@pravahaone/next/profile'
import type { ShippingAddressInput } from '@pravahaone/payload-store/lib'
import { usePravahaForm } from '@pravahaone/ui/components/form/form'
import { Button } from '@pravahaone/ui/components/ui/button'

/** The countries the ecommerce plugin ships to. */
const SHIPPING_COUNTRIES = defaultCountries.map((option) => option.value)

/**
 * A guest's shipping address: who receives it and
 * where, in the same fields and rules as a member's new address, kept on
 * the order alone, never saved. Once given it reads as one line the guest
 * may change.
 */
export const CheckoutGuestAddress = ({
  defaultCountry,
  given,
  onGiven,
}: {
  defaultCountry: CountryCode
  given: null | ShippingAddressInput
  /** Called with the address given, and with null when the guest changes it. */
  onGiven: (address: null | ShippingAddressInput) => void
}) => {
  const t = useTranslations('store.address')
  const locale = useLocale()
  const [problems, setProblems] = useState<PostalAddressProblems>({})
  const country = SHIPPING_COUNTRIES.includes(defaultCountry)
    ? defaultCountry
    : SHIPPING_COUNTRIES[0]!

  const form = usePravahaForm({
    defaultValues: {
      address: postalAddressForEdit({
        city: given?.city ?? '',
        country: given?.country ?? country,
        extendedAddress: given?.addressLine2 ?? '',
        postalCode: given?.postalCode ?? '',
        state: given?.state ?? '',
        streetAddress: given?.addressLine1 ?? '',
      }),
      company: given?.company ?? '',
      firstName: given?.firstName ?? '',
      lastName: given?.lastName ?? '',
      phone: given?.phone ?? '',
    },
    onSubmit: ({ value }) => {
      const found = postalAddressProblems(value.address)
      setProblems(found)
      if (Object.keys(found).length > 0 || !value.firstName.trim()) return
      const saved = postalAddressForSave(value.address)
      onGiven({
        addressLine1: saved.streetAddress,
        addressLine2: saved.extendedAddress || null,
        city: saved.city,
        company: value.company.trim() || null,
        country: saved.country,
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim() || null,
        phone: value.phone.trim() || null,
        postalCode: saved.postalCode || null,
        state: saved.state || null,
      })
    },
  })

  if (given) {
    return (
      <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
        <span>
          {[given.firstName, given.lastName].filter(Boolean).join(' ')}
        </span>
        <span className="opacity-70">
          {postalAddressLine(
            {
              city: given.city,
              country: given.country,
              extendedAddress: given.addressLine2 ?? '',
              postalCode: given.postalCode ?? '',
              state: given.state ?? '',
              streetAddress: given.addressLine1,
            },
            { defaultCountry, locale },
          )}
        </span>
        <Button
          className="self-start"
          onClick={() => onGiven(null)}
          size="sm"
          type="button"
          variant="outline"
        >
          {t('change')}
        </Button>
      </div>
    )
  }

  return (
    <form.AppForm>
      <form.FormRoot className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="firstName">
            {(field) => (
              <field.TextField
                id="checkout-guest-first-name"
                label={t('firstName')}
                required
              />
            )}
          </form.AppField>
          <form.AppField name="lastName">
            {(field) => (
              <field.TextField
                id="checkout-guest-last-name"
                label={t('lastName')}
              />
            )}
          </form.AppField>
        </div>

        <form.AppField name="company">
          {(field) => (
            <field.TextField id="checkout-guest-company" label={t('company')} />
          )}
        </form.AppField>

        <form.Field name="address">
          {(field) => (
            <PostalAddressFields
              countries={SHIPPING_COUNTRIES}
              idPrefix="checkout-guest"
              locale={locale}
              onChange={(next) => {
                setProblems((current) =>
                  problemsAfterEdit(current, field.state.value, next),
                )
                field.handleChange(next)
              }}
              problems={problems}
              value={field.state.value}
            />
          )}
        </form.Field>

        <form.AppField name="phone">
          {(field) => (
            <field.TextField
              id="checkout-guest-phone"
              label={t('phone')}
              type="tel"
            />
          )}
        </form.AppField>

        <form.SubmitButton className="self-start" pendingLabel={t('saving')}>
          {t('use')}
        </form.SubmitButton>
      </form.FormRoot>
    </form.AppForm>
  )
}

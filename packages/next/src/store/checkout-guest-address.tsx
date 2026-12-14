'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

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

/**
 * A shipping address given for this order: who receives it and where, in
 * any country, kept on the order; the summary says where the store's rates
 * do not ship. A guest's is never saved; a member may also save its
 * address to their profile (`onSaveToProfile`), the one address book. Once
 * given it reads as one line the customer may change.
 */
export const CheckoutGuestAddress = ({
  defaultCountry,
  given,
  initial,
  onGiven,
  onSaveToProfile,
}: {
  defaultCountry: CountryCode
  given: null | ShippingAddressInput
  /** Who receives it, filled in before anything is given: a member's own name and phone. */
  initial?: Pick<ShippingAddressInput, 'firstName' | 'lastName' | 'phone'>
  /**
   * Called with the address given, and with null when the customer changes it.
   */
  onGiven: (address: null | ShippingAddressInput) => void
  /**
   * Saves the address to the member's profile; absent for a guest, who is
   * not offered it.
   */
  onSaveToProfile?: (address: ShippingAddressInput) => Promise<void>
}) => {
  const t = useTranslations('store.address')
  const locale = useLocale()
  const [problems, setProblems] = useState<PostalAddressProblems>({})
  const [profileFailed, setProfileFailed] = useState(false)

  const form = usePravahaForm({
    defaultValues: {
      address: postalAddressForEdit({
        city: given?.city ?? '',
        country: given?.country ?? defaultCountry,
        dependentLocality: '',
        extendedAddress: given?.addressLine2 ?? '',
        postalCode: given?.postalCode ?? '',
        state: given?.state ?? '',
        streetAddress: given?.addressLine1 ?? '',
      }),
      company: given?.company ?? '',
      firstName: given?.firstName ?? initial?.firstName ?? '',
      lastName: given?.lastName ?? initial?.lastName ?? '',
      phone: given?.phone ?? initial?.phone ?? '',
      saveToProfile: false,
    },
    onSubmit: async ({ value }) => {
      const found = postalAddressProblems(value.address)
      setProblems(found)
      if (Object.keys(found).length > 0 || !value.firstName.trim()) return
      const saved = postalAddressForSave(value.address)
      const address: ShippingAddressInput = {
        addressLine1: saved.streetAddress,
        // An order's address has no line of its own for a neighborhood or
        // district; it goes on the second line, which prints below the
        // street, where the countries that have one put it.
        addressLine2:
          [saved.extendedAddress, saved.dependentLocality]
            .filter(Boolean)
            .join(', ') || null,
        city: saved.city,
        company: value.company.trim() || null,
        country: saved.country,
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim() || null,
        phone: value.phone.trim() || null,
        postalCode: saved.postalCode || null,
        state: saved.state || null,
      }
      // The order takes the address either way; a profile that could not
      // be saved is said, and blocks nothing.
      setProfileFailed(false)
      if (value.saveToProfile && onSaveToProfile) {
        await onSaveToProfile(address).catch(() => setProfileFailed(true))
      }
      onGiven(address)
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
              dependentLocality: '',
              extendedAddress: given.addressLine2 ?? '',
              postalCode: given.postalCode ?? '',
              state: given.state ?? '',
              streetAddress: given.addressLine1,
            },
            { defaultCountry, locale },
          )}
        </span>
        {profileFailed ? (
          <span className="opacity-70">{t('profileSaveFailed')}</span>
        ) : null}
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

        {onSaveToProfile ? (
          <form.AppField name="saveToProfile">
            {(field) => (
              <field.CheckboxField>{t('saveToProfile')}</field.CheckboxField>
            )}
          </form.AppField>
        ) : null}

        <form.SubmitButton className="self-start" pendingLabel={t('saving')}>
          {t('use')}
        </form.SubmitButton>
      </form.FormRoot>
    </form.AppForm>
  )
}

'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  PostalAddressFields,
  resolvePostalAddressSubdivision,
  normalizePostalAddress,
  formatOneLinePostalAddress,
  getPostalAddressProblems,
  omitEditedProblems,
  type PostalAddressProblems,
} from '@pravahaone/next/profile'
import type { ShippingAddressInput } from '@pravahaone/payload-store/lib'
import { usePravahaForm } from '@pravahaone/ui/components/form/form'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * A shipping address given for this order: who receives it and where, in
 * any country, in the account page's address form and held to the same
 * country's rules, kept on the order; the summary says where the store's
 * rates do not ship. A guest's is never saved; a member may also save its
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
  /**
   * Who receives it, filled in before anything is given: a member's own name.
   */
  initial?: Pick<ShippingAddressInput, 'recipient'>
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
      address: resolvePostalAddressSubdivision({
        country: given?.country ?? defaultCountry,
        dependentLocality: given?.dependentLocality ?? '',
        extendedAddress: given?.extendedAddress ?? '',
        locality: given?.locality ?? '',
        postalCode: given?.postalCode ?? '',
        region: given?.region ?? '',
        streetAddress: given?.streetAddress ?? '',
      }),
      organization: given?.organization ?? '',
      recipient: given?.recipient ?? initial?.recipient ?? '',
      saveToProfile: false,
    },
    onSubmit: async ({ value }) => {
      const found = getPostalAddressProblems(value.address)
      setProblems(found)
      if (Object.keys(found).length > 0 || !value.recipient.trim()) return
      const saved = normalizePostalAddress(value.address)
      const address: ShippingAddressInput = {
        country: saved.country,
        dependentLocality: saved.dependentLocality || null,
        extendedAddress: saved.extendedAddress || null,
        locality: saved.locality || null,
        organization: value.organization.trim() || null,
        postalCode: saved.postalCode || null,
        recipient: value.recipient.trim(),
        region: saved.region || null,
        streetAddress: saved.streetAddress,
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
          {[given.recipient, given.organization].filter(Boolean).join(', ')}
        </span>
        <span className="opacity-70">
          {formatOneLinePostalAddress(
            {
              country: given.country,
              dependentLocality: given.dependentLocality ?? '',
              extendedAddress: given.extendedAddress ?? '',
              locality: given.locality ?? '',
              postalCode: given.postalCode ?? '',
              region: given.region ?? '',
              streetAddress: given.streetAddress,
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
        <form.AppField name="recipient">
          {(field) => (
            <field.TextField
              id="checkout-guest-recipient"
              label={t('recipient')}
              required
            />
          )}
        </form.AppField>

        <form.AppField name="organization">
          {(field) => (
            <field.TextField
              id="checkout-guest-organization"
              label={t('organization')}
            />
          )}
        </form.AppField>

        <form.Field name="address">
          {(field) => (
            <PostalAddressFields
              idPrefix="checkout-guest"
              locale={locale}
              onChange={(next) => {
                setProblems((current) =>
                  omitEditedProblems(current, field.state.value, next),
                )
                field.handleChange(next)
              }}
              problems={problems}
              value={field.state.value}
            />
          )}
        </form.Field>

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

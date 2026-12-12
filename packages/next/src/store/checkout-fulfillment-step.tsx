'use client'

import { useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import type { User } from '@pravahaone/payload-profile/types'
import type {
  FulfillmentMethod,
  ShippingAddressInput,
} from '@pravahaone/payload-store/lib'
import type { PickupLocation } from '@pravahaone/payload-store/types'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  RadioGroup,
  RadioGroupItem,
} from '@pravahaone/ui/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@pravahaone/ui/components/ui/select'
import { Textarea } from '@pravahaone/ui/components/ui/textarea'

import { CheckoutAddressStep } from './checkout-address-step'
import { CheckoutGuestAddress } from './checkout-guest-address'

/** What the customer chose about how the order reaches them. */
export type FulfillmentChoice = {
  method: FulfillmentMethod
  pickupLocationId: null | string
  /** An address on the member's profile. */
  address: null | { country: string; id: string }
  /**
   * An address given for this order: a guest's, or a member's other than
   * their saved ones.
   */
  given: null | ShippingAddressInput
  contactPhone: string
  /** What the customer wants the store to know, if anything. */
  note: string
}

/**
 * The fulfillment step: how the order reaches the customer, and a phone to
 * reach them at. The order is collected at a location that offers pickup,
 * or shipped to an address on the member's profile or one given for this
 * order. The contact phone is required for a shipment and optional for a
 * pickup, and prefilled from the account's primary phone.
 */
export const CheckoutFulfillmentStep = ({
  choice,
  defaultCountry,
  onChange,
  pickupLocations,
  user,
}: {
  choice: FulfillmentChoice
  defaultCountry: CountryCode
  onChange: (choice: FulfillmentChoice) => void
  pickupLocations: PickupLocation[]
  /** The signed-in customer, or null for a guest. */
  user: null | User
}) => {
  const t = useTranslations('store.fulfillment')
  const update = (patch: Partial<FulfillmentChoice>) =>
    onChange({ ...choice, ...patch })

  return (
    <div className="flex flex-col gap-4">
      {pickupLocations.length > 0 && (
        <RadioGroup
          aria-label={t('how')}
          onValueChange={(value) =>
            update({ method: value === 'pickup' ? 'pickup' : 'ship' })
          }
          value={choice.method}
        >
          <label className="flex items-center gap-2 text-sm">
            <RadioGroupItem value="ship" />
            {t('ship')}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <RadioGroupItem value="pickup" />
            {t('pickup')}
          </label>
        </RadioGroup>
      )}

      {choice.method === 'pickup' ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="checkout-pickup-location">{t('pickupAt')}</Label>
          <Select
            onValueChange={(value) =>
              update({ pickupLocationId: value ?? null })
            }
            value={choice.pickupLocationId ?? null}
          >
            <SelectTrigger className="w-full" id="checkout-pickup-location">
              <SelectValue placeholder={t('chooseLocation')}>
                {(value: null | string) =>
                  pickupLocations.find((location) => location.id === value)
                    ?.name ?? null
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {pickupLocations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : user ? (
        <CheckoutAddressStep
          defaultCountry={defaultCountry}
          given={choice.given}
          onGiven={(given) => update({ given })}
          onSelect={(address) => update({ address })}
          selectedId={choice.address?.id ?? null}
          user={user}
        />
      ) : (
        <CheckoutGuestAddress
          defaultCountry={defaultCountry}
          given={choice.given}
          onGiven={(given) => update({ given })}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="checkout-contact-phone">
          {choice.method === 'ship'
            ? t('contactPhone')
            : t('contactPhoneOptional')}
        </Label>
        <Input
          id="checkout-contact-phone"
          onChange={(event) => update({ contactPhone: event.target.value })}
          required={choice.method === 'ship'}
          type="tel"
          value={choice.contactPhone}
        />
        <p className="text-xs text-muted-foreground">
          {choice.method === 'ship' ? t('phoneHelpShip') : t('phoneHelpPickup')}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="checkout-note">{t('note')}</Label>
        <Textarea
          id="checkout-note"
          maxLength={500}
          onChange={(event) => update({ note: event.target.value })}
          rows={3}
          value={choice.note}
        />
      </div>
    </div>
  )
}

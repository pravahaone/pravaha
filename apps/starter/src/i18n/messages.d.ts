import type { ContentMessages } from '@pravahaone/payload-content/messages'
import type { DonationMessages } from '@pravahaone/payload-donation/messages'
import type { LocationMessages } from '@pravahaone/payload-location/messages'
import type { PaymentMessages } from '@pravahaone/payload-payment/messages'
import type { ProfileMessages } from '@pravahaone/payload-profile/messages'
import type { PublicationMessages } from '@pravahaone/payload-publication/messages'
import type { ReservationMessages } from '@pravahaone/payload-reservation/messages'
import type { StoreMessages } from '@pravahaone/payload-store/messages'
import type { SubscriptionMessages } from '@pravahaone/payload-subscription/messages'

declare module 'use-intl' {
  /**
   * next-intl's `AppConfig`, given the modules' English messages, so
   * `useTranslations` and `getTranslations` type their keys; `tsc --noEmit`
   * resolves it without a build step. A site with strings of its own adds
   * `typeof` its file here.
   */
  interface AppConfig {
    Messages: ContentMessages &
      DonationMessages &
      LocationMessages &
      PaymentMessages &
      ProfileMessages &
      PublicationMessages &
      ReservationMessages &
      StoreMessages &
      SubscriptionMessages
  }
}

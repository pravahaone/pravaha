import { AccountGate } from '@pravahaone/next/profile'

import { NewsletterPreferencesSection } from './newsletter-preferences-section'

/**
 * The account's Notifications page: the newsletter preference center.
 * `tags` names the collection subscriptions point at, where the site
 * renamed it (`getSubscriptionOptions(payload).slugMap.tags`).
 */
export const NotificationsClient = (props: {
  locale: string
  tags?: string
}) => (
  <AccountGate locale={props.locale}>
    <div className="flex flex-col gap-8">
      <NewsletterPreferencesSection tags={props.tags} />
    </div>
  </AccountGate>
)

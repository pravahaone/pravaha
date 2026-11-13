import { ConfirmClient, UnsubscribeClient } from '@pravahaone/next/subscription'

import { tokenView } from '../shared/token-view'

// The confirmation page, given the site's languages for the one the
// subscription is kept in.
const confirm = tokenView(
  'subscription',
  'confirm.title',
  (locale, param, site) => (
    <ConfirmClient
      locale={locale}
      locales={site.locales}
      token={param('token')}
    />
  ),
)

const unsubscribe = tokenView(
  'subscription',
  'unsubscribe.title',
  (locale, param) => (
    <UnsubscribeClient
      locale={locale}
      token={param('token')}
      tag={param('tag')}
    />
  ),
)

/** The page a confirmation mail's link opens. */
export const NewsletterConfirmPage = confirm.View
/** Returns the subscription confirmation page's title, never indexed. */
export const generateNewsletterConfirmMetadata = confirm.generateMetadata
/** The page an issue's unsubscribe link opens. */
export const NewsletterUnsubscribePage = unsubscribe.View
/** Returns the unsubscribe page's title, never indexed. */
export const generateNewsletterUnsubscribeMetadata =
  unsubscribe.generateMetadata

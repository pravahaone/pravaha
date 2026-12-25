import type { Payload } from 'payload'

import { getSubscriptionOptions } from '@pravahaone/payload-subscription/options'
import { getSubscribableTags } from '@pravahaone/payload-subscription/server'

import { NewsletterSignupForm, type SignupTag } from './signup-form'

/**
 * The signup form with the subscribable tags read on the server, so the
 * list is right on first paint. Retired tags are left out so a retired
 * mailing cannot be subscribed to from an old page; the endpoint checks
 * again for the same reason. Where the plugin's `requireAccount` is set, a
 * visitor is shown the way to sign in instead. A disabled plugin answers no
 * request to subscribe, so nothing is drawn.
 */
export const NewsletterSignup = async ({
  locale,
  payload,
  source,
}: {
  locale: string
  payload: Payload
  source?: string
}) => {
  const { disabled, requireAccount } = getSubscriptionOptions(payload)
  if (disabled) return null

  const tags: SignupTag[] = (
    await getSubscribableTags({ locale, payload })
  ).map((tag) => ({
    description: tag.newsletter?.description,
    name: tag.title,
    slug: tag.slug,
  }))

  return (
    <NewsletterSignupForm
      locale={locale}
      requireAccount={requireAccount}
      source={source}
      tags={tags}
    />
  )
}

/**
 * The `newsletterSignup` block on a page: `NewsletterSignup` in the page's
 * language. Name it in the site's renderers with `payload: true`, since it
 * reads the tags.
 */
export const NewsletterSignupBlock = ({
  locale,
  payload,
}: {
  locale: string
  payload: Payload
}) => (
  // As wide as the content module's form block.
  <div className="lg:max-w-3xl">
    <NewsletterSignup locale={locale} payload={payload} />
  </div>
)

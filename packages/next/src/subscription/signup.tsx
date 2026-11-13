import type { Payload } from 'payload'

import { subscribableTags } from '@pravahaone/payload-subscription/server'

import { NewsletterSignupForm, type SignupTag } from './signup-form'

/**
 * The signup form with the subscribable tags read on the server, so the
 * list is right on first paint. Retired tags are left out so a retired
 * mailing cannot be subscribed to from an old page; the endpoint checks
 * again for the same reason.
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
  const tags: SignupTag[] = (await subscribableTags({ locale, payload })).map(
    (tag) => ({
      description: tag.newsletter?.description,
      name: tag.title,
      slug: tag.slug,
    }),
  )

  return <NewsletterSignupForm locale={locale} source={source} tags={tags} />
}

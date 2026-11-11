import { draftMode, headers } from 'next/headers'

import type { CollectionSlug, TypedLocale, Where } from 'payload'

import type { ConfigArg } from '../shared/args'
import { payloadOf, pravahaOf } from '../shared/site'

/**
 * The document a page shows: the first `where` finds in `collection`, in
 * the route's language with the default language's words where it has
 * none. In draft mode it is read as the signed-in editor, drafts included,
 * under the collection's own access rules; without a session, as the
 * public reads it.
 */
export const pageDocument = async <T>(
  config: ConfigArg,
  collection: string,
  where: Where,
  locale: string,
): Promise<null | T> => {
  const [{ isEnabled: draft }, payload, { site }] = await Promise.all([
    draftMode(),
    payloadOf(config),
    pravahaOf(config),
  ])
  // A session that fails to verify reads as the public, not as an error.
  const user = draft
    ? await payload.auth({ headers: await headers() }).then(
        ({ user }) => user,
        () => null,
      )
    : null
  const result = await payload.find({
    collection: collection as CollectionSlug,
    draft: Boolean(user),
    fallbackLocale: site.defaultLocale as TypedLocale,
    limit: 1,
    locale: locale as TypedLocale,
    overrideAccess: false,
    pagination: false,
    user,
    where,
  })
  return (result.docs[0] as T | undefined) ?? null
}

/**
 * Returns the `slug` of every published document in `collection`, for a
 * route's static params.
 */
export const publishedSlugs = async (
  config: ConfigArg,
  collection: string,
  where?: Where,
): Promise<string[]> => {
  const payload = await payloadOf(config)
  const result = await payload.find({
    collection: collection as CollectionSlug,
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: { slug: true } as never,
    where,
  })
  return result.docs
    .map((doc) => (doc as { slug?: null | string }).slug)
    .filter((slug): slug is string => Boolean(slug))
}

import { draftMode, headers } from 'next/headers'

import type { CollectionSlug, TypedLocale, Where } from 'payload'

import type { ConfigArg } from '../shared/args'
import { loadPayload } from '../shared/site'

/**
 * Returns the document a page shows: the first `where` finds in
 * `collection`, in the route's language with the words of the language it
 * falls back to where it has none. In draft mode it is read as the
 * signed-in editor, drafts included, under the collection's own access
 * rules; without a session, as the public reads it.
 *
 * @example
 * ```ts
 * const where = { slug: { equals: slug } }
 * const post = await getPageDocument<Post>(config, 'posts', where, locale)
 * ```
 */
export const getPageDocument = async <T>(
  config: ConfigArg,
  collection: string,
  where: Where,
  locale: string,
): Promise<null | T> => {
  const [{ isEnabled: draft }, payload] = await Promise.all([
    draftMode(),
    loadPayload(config),
  ])
  // A session that fails to verify reads as the public, not as an error.
  const user = draft
    ? await payload.auth({ headers: await headers() }).then(
        ({ user }) => user,
        () => null,
      )
    : null
  return (await payload.findOne({
    collection: collection as CollectionSlug,
    draft: Boolean(user),
    locale: locale as TypedLocale,
    overrideAccess: false,
    user,
    where,
  })) as T | null
}

/**
 * Returns the `slug` of every published document in `collection`, for a
 * route's static params.
 */
export const getPublishedSlugs = async (
  config: ConfigArg,
  collection: string,
  where?: Where,
): Promise<string[]> => {
  const payload = await loadPayload(config)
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

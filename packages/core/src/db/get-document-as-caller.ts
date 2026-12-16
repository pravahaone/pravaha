import type { CollectionSlug, PayloadRequest } from 'payload'

/**
 * Returns a document as the request's own user may read it through its
 * collection, at depth 0, or `null` when they may not: what a custom endpoint
 * answers with after a write with `overrideAccess`, as Payload's REST answers
 * a write with access applied.
 *
 * Never answer with the write's own result, which was read past access: at
 * depth 1 every relationship to `users` in it (a booking's customer, the
 * authorship stamps, whoever took a payment) is the whole account with field
 * access skipped, and at any depth a field closed to the caller is open.
 */
export const getDocumentAsCaller = async <T = Record<string, unknown>>(
  req: PayloadRequest,
  collection: CollectionSlug,
  id: number | string,
): Promise<null | T> =>
  (await req.payload.findByID({
    collection,
    depth: 0,
    disableErrors: true,
    id,
    overrideAccess: false,
    req,
  })) as null | T

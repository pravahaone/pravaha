import type { CollectionBeforeChangeHook, TypeWithID } from 'payload'

/** Sets `publishedAt` to now on create or update when the request left it empty. */
export const populatePublishedAt: CollectionBeforeChangeHook<
  TypeWithID & { publishedAt?: Date | null | string }
> = ({ data, operation, req }) => {
  if (operation === 'create' || operation === 'update') {
    if (req.data && !req.data.publishedAt) {
      return {
        ...data,
        publishedAt: new Date(),
      }
    }
  }

  return data
}

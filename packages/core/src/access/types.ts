import type { AccessArgs } from 'payload'

/**
 * An access function that always answers with a plain boolean and never a
 * `Where` query.
 *
 * Payload has three distinct access contracts: `Access` may return a `Where`,
 * `FieldAccess` must return a boolean with different arguments, and
 * `CollectionConfig.access.admin` (the admin panel gate) is typed as a
 * boolean-only function, so an `Access` cannot be assigned to it. Helpers
 * annotated with this type fit every slot, since a boolean is still an
 * `AccessResult`, and the annotation says what the helper is: a question about
 * the user alone that never narrows a result set.
 */
export type BooleanAccess = (args: AccessArgs) => boolean

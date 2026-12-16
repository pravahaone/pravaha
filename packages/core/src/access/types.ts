import type { AccessArgs } from 'payload'

/**
 * An access function that always answers with a plain boolean and never a
 * `Where` query.
 *
 * Payload has three access types: `Access` may return a `Where`,
 * `FieldAccess` must return a boolean and takes other arguments, and
 * `CollectionConfig.access.admin`, which decides who opens the admin panel,
 * takes only a boolean, so an `Access` cannot be assigned to it. A helper of
 * this type fits all three, since a boolean is still an `AccessResult`.
 */
export type BooleanAccess = (args: AccessArgs) => boolean

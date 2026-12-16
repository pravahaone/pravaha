import type { JsonObject, TypeWithID } from 'payload'

/**
 * A module's document and global types: the site's generated ones where it
 * has them.
 */
export type { ResolveDocument, ResolveGlobal } from '@pravahaone/shared/payload'

/** A document nothing more is known of: its id, and whatever fields it has. */
export type UntypedDocument = JsonObject & TypeWithID

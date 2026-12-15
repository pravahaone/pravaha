import type { JsonObject, TypeWithID } from 'payload'

/** A plugin's document and global types, the site's where it has generated them (shared's). */
export type { ResolveDocument, ResolveGlobal } from '@pravahaone/shared/payload'

/** A document nothing more is known of: its id, and whatever fields it has. */
export type UntypedDocument = JsonObject & TypeWithID

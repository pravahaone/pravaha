import type { GeneratedTypes, JsonObject, TypeWithID } from 'payload'

/**
 * A plugin's document types, resolved through Payload's `GeneratedTypes`
 * augmentation rather than a generated file of the plugin's own (the ecommerce plugin's construction): the site's generated
 * type for a collection where it has one, the fallback where it has none.
 * `GeneratedTypes` is empty until augmented, so an unaugmented site takes
 * the second branch for every slug, and a plugin's fallback carries the
 * fields its own code reads, so the package type-checks either way.
 */
export type ResolveDocument<
  Slug extends string,
  Fallback,
> = GeneratedTypes extends {
  collections: { [K in Slug]: infer Doc }
}
  ? Doc
  : Fallback

/** A plugin's global types, resolved the same way: the site's where it has one, the fallback where not. */
export type ResolveGlobal<
  Slug extends string,
  Fallback,
> = GeneratedTypes extends {
  globals: { [K in Slug]: infer Doc }
}
  ? Doc
  : Fallback

/** A document nothing more is known of: its id, and whatever fields it has. */
export type UntypedDocument = JsonObject & TypeWithID

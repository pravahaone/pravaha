import type { Config, Field, FlattenedField } from 'payload'

/** What Payload hands a `typescript.schema` contribution, by its own type. */
type SchemaHook = NonNullable<
  NonNullable<Config['typescript']>['schema']
>[number]
type SchemaArgs = Parameters<SchemaHook>[0]
type JSONSchema4 = SchemaArgs['jsonSchema']
type I18n = SchemaArgs['i18n']
/** A collection, a global or a field: anything with an `admin` block. */
type Described = { admin?: object }

/**
 * Puts a translated description back into the generated types.
 *
 * `payload generate:types` prints a field's or a collection's
 * `admin.description` as the JSDoc of the generated property, but only
 * when the description is a string or a per-language map: a function it
 * leaves out, on the grounds that its output may vary. Every description a
 * Pravaha module gives is a function (`tr('profile:…')`, read from the
 * panel's translations at render time, so a site can override it and
 * choose its language), and so every module's fields lost their comments
 *. This contribution to `config.typescript.schema` walks each
 * collection and global after Payload has built the schema, resolves each
 * function with the `i18n` the generator initialized (the config's own
 * merged translations, in its default language), and writes the result
 * where Payload would have written a string. A description that is already
 * there is left alone; a function that returns nothing writes nothing.
 */
const addTranslatedDescriptions: SchemaHook = ({
  config,
  i18n,
  jsonSchema,
}) => {
  const defs = jsonSchema.$defs ?? {}
  const resolveRef = (
    schema: JSONSchema4 | undefined,
  ): JSONSchema4 | undefined => {
    const ref = schema?.$ref
    if (typeof ref !== 'string') return schema
    const name = ref.replace('#/$defs/', '')
    return defs[name]
  }
  const resolve = (entity: Described | undefined): string | undefined => {
    const description = (entity?.admin as { description?: unknown } | undefined)
      ?.description
    if (typeof description !== 'function') return undefined
    try {
      const value = (
        description as (args: { i18n: I18n; t: I18n['t'] }) => unknown
      )({
        i18n,
        t: i18n.t,
      })
      return typeof value === 'string' && value ? value : undefined
    } catch {
      return undefined
    }
  }
  const describe = (schema: JSONSchema4 | undefined, entity: Described) => {
    if (!schema || schema.description) return
    const description = resolve(entity)
    if (description) schema.description = description
  }
  const walk = (
    schema: JSONSchema4 | undefined,
    fields: readonly (Field | FlattenedField)[] | undefined,
  ) => {
    if (!fields) return
    const target = resolveRef(schema)
    const properties = target?.properties
    if (!properties) return
    for (const field of fields) {
      // oxlint-disable-next-line pravaha/restricted-syntax -- a FlattenedField, which Payload's field guards do not take
      if (!('name' in field) || !field.name) continue
      const property = properties[field.name]
      if (!property) continue
      describe(resolveRef(property), field)
      if (field.type === 'blocks') {
        // Each block is one branch of the array's `oneOf`, told apart by
        // its `blockType`; a block named by slug is one of the config's.
        const items = resolveRef(property)?.items
        const branches = (Array.isArray(items) ? items[0] : items)?.oneOf ?? []
        for (const blockOrSlug of field.blocks) {
          const block =
            typeof blockOrSlug === 'string'
              ? config.blocks?.find(
                  (candidate) => candidate.slug === blockOrSlug,
                )
              : blockOrSlug
          if (!block) continue
          const branch = branches
            .map(resolveRef)
            .find(
              (candidate) =>
                candidate?.properties?.blockType?.const === block.slug,
            )
          walk(
            branch,
            (block as { flattenedFields?: readonly FlattenedField[] })
              .flattenedFields,
          )
        }
      } else if (
        'flattenedFields' in field &&
        Array.isArray(field.flattenedFields)
      ) {
        // A group, a named tab, or an array: nested properties, under
        // `items` for an array.
        const nested =
          field.type === 'array' ? resolveRef(property)?.items : property
        walk(
          Array.isArray(nested) ? nested[0] : nested,
          field.flattenedFields as readonly FlattenedField[],
        )
      }
    }
  }
  for (const entity of [
    ...(config.collections ?? []),
    ...(config.globals ?? []),
  ]) {
    for (const key of [entity.slug, `${entity.slug}_input`]) {
      const schema = defs[key]
      if (!schema) continue
      describe(schema, entity)
      walk(schema, entity.flattenedFields)
    }
  }
  return jsonSchema
}

/** Installs `addTranslatedDescriptions` once on a config. */
export const registerDescribedTypes = (config: Config): void => {
  const schema = config.typescript?.schema ?? []
  if (schema.includes(addTranslatedDescriptions)) return
  config.typescript = {
    ...config.typescript,
    schema: [...schema, addTranslatedDescriptions],
  }
}

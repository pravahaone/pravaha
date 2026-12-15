import type { Config } from 'payload'

import {
  attachAccessDeclaration,
  type AccessDeclaration,
} from '../../access/declare'

/** What each operation of a plugin's collections or globals asks, by slug, as the audit reads it. */
export type AccessDeclarations = Readonly<
  Record<string, Readonly<Record<string, AccessDeclaration>>>
>

/** An operation that asks for any of the capabilities. */
export const createCapabilityDeclaration = (
  ...capabilities: string[]
): AccessDeclaration => ({
  capabilities,
  kind: 'capability',
})

/**
 * Declares a plugin's own rules to the access audit, the plugin
 * telling the platform nothing: each named operation's rule is wrapped so
 * the declaration rides on a function of the platform's, and answers as it
 * did. An adapter calls it from `pravaha()`'s closing plugin, before the
 * survey.
 */
export const declareAccess = (
  config: Config,
  {
    collections = {},
    globals = {},
  }: { collections?: AccessDeclarations; globals?: AccessDeclarations },
): void => {
  for (const [entities, declarations] of [
    [config.collections, collections],
    [config.globals, globals],
  ] as const) {
    for (const entity of entities ?? []) {
      const byOperation = declarations[entity.slug]
      if (!byOperation || !entity.access) continue
      const access = entity.access as Record<
        string,
        ((args: never) => unknown) | undefined
      >
      for (const [operation, declaration] of Object.entries(byOperation)) {
        const own = access[operation]
        if (own)
          access[operation] = attachAccessDeclaration(
            (args: never) => own(args),
            declaration,
          )
      }
    }
  }
}

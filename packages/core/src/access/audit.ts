import type { Access } from 'payload'

import type { AccessRegistry } from './capabilities'
import { getAccessDeclaration, resolveDeclaredCapabilities } from './declare'

/**
 * Every collection and global declares every operation through named,
 * registered capabilities, so that the deny-by-default promise can be checked. The audit reads the access functions deny-by-default access kept
 * before Payload wrapped them, so a collection a plugin brings is covered,
 * and asks each one what it declares. What it cannot trace is the
 * finding, in three kinds:
 *
 * - `unnamed`: no function; Payload answers "any signed-in user".
 * - `untraceable`: a function with no declaration (an inline rule, or a
 *   helper not yet declared), which nobody can audit without reading it.
 * - `unregistered:<key>`: a declared capability no module registered, so
 *   nobody can hold it and the operation is closed by accident.
 *
 * What is traced (a capability, the owner's rows, what is published,
 * a signed-in account, the public, nobody) is reported by kind and is no
 * finding: a public read on a public collection is a declaration too.
 */
type AccessFindingKind = 'unnamed' | 'unregistered' | 'untraceable'

export type AccessFinding = {
  /** `unregistered:store.manageOrders`, `untraceable`, `unnamed`. */
  detail: string
  kind: AccessFindingKind
  /** `posts.update`, `meta (global).read`. */
  operation: string
}

type AccessAuditEntry = {
  /** The capabilities the rule names, resolved now. */
  capabilities: readonly string[]
  /** What the rule declared, or the finding's kind. */
  kind: string
  operation: string
}

export type AccessAudit = {
  entries: AccessAuditEntry[]
  findings: AccessFinding[]
}

/** The operations a collection must name, or Payload answers "any signed-in user". */
const COLLECTION_OPERATIONS = ['create', 'delete', 'read', 'update'] as const
const GLOBAL_OPERATIONS = ['read', 'update'] as const

/** Whether the slug is one of Payload's own collections, which take no access from a config. */
const isPayloadOwn = (slug: string) => slug.startsWith('payload-')

/**
 * Audits `own` (the deny-by-default map of each collection's and global's access
 * as its config wrote it, keyed `collections.<slug>.<op>` and
 * `globals.<slug>.<op>`) against the registered capabilities.
 */
export const auditAccess = (
  access: AccessRegistry,
  own: ReadonlyMap<string, Access | undefined>,
): AccessAudit => {
  const registered = access.capabilities
  const entries: AccessAuditEntry[] = []
  const findings: AccessFinding[] = []
  const seen = new Map<string, { global: boolean; slug: string }>()
  for (const key of own.keys()) {
    const [kind, slug] = key.split('.') as [string, string]
    if (isPayloadOwn(slug)) continue
    seen.set(`${kind}.${slug}`, { global: kind === 'globals', slug })
  }
  for (const [prefix, { global, slug }] of seen) {
    const label = global ? `${slug} (global)` : slug
    const operations = global ? GLOBAL_OPERATIONS : COLLECTION_OPERATIONS
    for (const operation of operations) {
      const name = `${label}.${operation}`
      const rule = own.get(`${prefix}.${operation}`)
      if (!rule) {
        findings.push({ detail: 'unnamed', kind: 'unnamed', operation: name })
        entries.push({ capabilities: [], kind: 'unnamed', operation: name })
        continue
      }
      const declaration = getAccessDeclaration(rule)
      if (!declaration) {
        findings.push({
          detail: 'untraceable',
          kind: 'untraceable',
          operation: name,
        })
        entries.push({ capabilities: [], kind: 'untraceable', operation: name })
        continue
      }
      const capabilities =
        'capabilities' in declaration
          ? resolveDeclaredCapabilities(declaration.capabilities, access)
          : []
      for (const capability of capabilities) {
        if (!registered.has(capability)) {
          findings.push({
            detail: `unregistered:${capability}`,
            kind: 'unregistered',
            operation: name,
          })
        }
      }
      entries.push({
        capabilities,
        kind:
          declaration.kind === 'public' && declaration.only
            ? `public:${declaration.only}`
            : declaration.kind,
        operation: name,
      })
    }
  }
  return { entries, findings }
}

import type { Access } from 'payload'

import type { AccessRegistry } from './capabilities'
import { getAccessDeclaration, resolveDeclaredCapabilities } from './declare'

/**
 * The kind of an access finding: an operation whose rule the audit cannot
 * trace to declared, registered capabilities.
 *
 * - `unnamed`: no access function; Payload then allows any signed-in user.
 * - `untraceable`: a function with no declaration (an inline rule, or a
 *   helper that attaches none), which only reading its code can audit.
 * - `unregistered`: a declared capability no module registered, so nobody
 *   can hold it and the operation is closed by mistake.
 */
type AccessFindingKind = 'unnamed' | 'unregistered' | 'untraceable'

export type AccessFinding = {
  /** The finding: `unnamed`, `untraceable` or `unregistered:<capability>`. */
  detail: string
  kind: AccessFindingKind
  /** The operation, as `posts.update` or `meta (global).read`. */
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

/**
 * The operations a collection must name, or Payload answers "any signed-in
 * user".
 */
const COLLECTION_OPERATIONS = ['create', 'delete', 'read', 'update'] as const
const GLOBAL_OPERATIONS = ['read', 'update'] as const

/**
 * Returns whether `slug` is one of Payload's own collections, which take no
 * access from a config.
 */
const isPayloadOwn = (slug: string) => slug.startsWith('payload-')

/**
 * Returns the audit of `own` against the registered capabilities: an entry
 * for every operation, and a finding for each rule it cannot trace.
 *
 * `own` is each collection's and global's access as its config wrote it,
 * before Payload wrapped it, keyed `collections.<slug>.<op>` and
 * `globals.<slug>.<op>`, so a collection a plugin adds is covered. A traced
 * rule (a capability, the owner's rows, what is published, a signed-in
 * account, the public, nobody) is no finding: a public read is a
 * declaration too.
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

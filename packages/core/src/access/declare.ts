// Every collection and global declares every operation through named,
// registered capabilities. Payload wraps an access function and no
// capability can be read back out of a closure, so each helper that makes one
// attaches a declaration, which `access:check` reads off the resolved config.

import type { AccessRegistry } from './capabilities'

/** Capabilities as given, or read from the config's declarations when asked, for a rule whose capabilities modules register later. */
export type DeclaredCapabilities =
  | ((access: AccessRegistry) => readonly string[])
  | readonly string[]

/** What an access function says of itself; one without is the finding, an inline rule or an undeclared helper. */
export type AccessDeclaration =
  /** Held by whoever has any of the capabilities: `can('store.manageOrders')`. */
  | { capabilities: DeclaredCapabilities; kind: 'capability' }
  /** The owner's own rows, or whoever has any of the capabilities. */
  | { capabilities: DeclaredCapabilities; kind: 'owner' }
  | { kind: 'signed-in' }
  /** Anyone, or anyone for what is published. */
  | { kind: 'public'; only?: 'published' }
  /** What is published for anyone; everything for whoever has any of the capabilities. */
  | { capabilities: DeclaredCapabilities; kind: 'published' }
  /** Less than what is published, by the rule's own condition (a wall); everything for holders. */
  | { capabilities: DeclaredCapabilities; kind: 'narrowed' }
  /** Nobody: the operation is closed. */
  | { kind: 'nobody' }

const DECLARATION = Symbol.for('pravaha.access.declaration')

type Declared = { [DECLARATION]?: AccessDeclaration }

/** Attaches `declaration` to `fn` and returns it, for a helper that makes access functions. */
export const attachAccessDeclaration = <F extends object>(
  fn: F,
  declaration: AccessDeclaration,
): F => {
  Object.defineProperty(fn, DECLARATION, {
    configurable: false,
    enumerable: false,
    value: declaration,
    writable: false,
  })
  return fn
}

/** The declaration an access function carries, or none. */
export const getAccessDeclaration = (
  fn: unknown,
): AccessDeclaration | undefined =>
  fn && typeof fn === 'function' ? (fn as Declared)[DECLARATION] : undefined

/** A rule that answers `true` for everyone, declared as such. */
export const attachPublicDeclaration = <F extends object>(fn: F): F =>
  attachAccessDeclaration(fn, { kind: 'public' })

/** A rule over the person's capabilities, declared with them. */
export const attachCapabilityDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'capability' })

/** A rule over the owner's rows or the person's capabilities, declared with them. */
export const attachOwnerDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'owner' })

/** A rule that shows anyone what is published and holders of the capabilities everything. */
export const attachPublishedDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'published' })

/** The capabilities a declaration names, read now from `access`. */
export const resolveDeclaredCapabilities = (
  capabilities: DeclaredCapabilities,
  access: AccessRegistry,
): readonly string[] =>
  typeof capabilities === 'function' ? capabilities(access) : capabilities

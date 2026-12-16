import type { AccessRegistry } from './capabilities'

/** A declaration's capabilities, or a function that reads them later. */
export type DeclaredCapabilities =
  | ((access: AccessRegistry) => readonly string[])
  | readonly string[]

/**
 * What an access function declares about itself, for `access:check`. A
 * closure hides its capabilities, so each helper attaches one; a function
 * without one is an `untraceable` finding.
 */
export type AccessDeclaration =
  /** Whoever has any of the capabilities: `can('store.manageOrders')`. */
  | { capabilities: DeclaredCapabilities; kind: 'capability' }
  /** The owner's own rows, or whoever has any of the capabilities. */
  | { capabilities: DeclaredCapabilities; kind: 'owner' }
  | { kind: 'signed-in' }
  /** Anyone, or anyone for what is published. */
  | { kind: 'public'; only?: 'published' }
  /** What is published for anyone; everything for the capabilities. */
  | { capabilities: DeclaredCapabilities; kind: 'published' }
  /** Less than what is published (an audience); all for the capabilities. */
  | { capabilities: DeclaredCapabilities; kind: 'narrowed' }
  /** Nobody: the operation is closed. */
  | { kind: 'nobody' }

const DECLARATION = Symbol.for('pravaha.access.declaration')

type Declared = { [DECLARATION]?: AccessDeclaration }

/** Attaches `declaration` to `fn` and returns `fn`. */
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

/** Returns the declaration an access function carries, or undefined. */
export const getAccessDeclaration = (
  fn: unknown,
): AccessDeclaration | undefined =>
  fn && typeof fn === 'function' ? (fn as Declared)[DECLARATION] : undefined

/** Returns `fn` declared as a rule that allows everyone. */
export const attachPublicDeclaration = <F extends object>(fn: F): F =>
  attachAccessDeclaration(fn, { kind: 'public' })

/** Returns `fn` declared as a rule over the person's `capabilities`. */
export const attachCapabilityDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'capability' })

/** Returns `fn` declared as a rule over own rows or `capabilities`. */
export const attachOwnerDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'owner' })

/** Returns `fn` declared as public when published, else for `capabilities`. */
export const attachPublishedDeclaration = <F extends object>(
  fn: F,
  capabilities: DeclaredCapabilities,
): F => attachAccessDeclaration(fn, { capabilities, kind: 'published' })

/** Returns the capabilities a declaration names, read now from `access`. */
export const resolveDeclaredCapabilities = (
  capabilities: DeclaredCapabilities,
  access: AccessRegistry,
): readonly string[] =>
  typeof capabilities === 'function' ? capabilities(access) : capabilities

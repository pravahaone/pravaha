import type { Access, FieldAccess, PayloadRequest } from 'payload'

import {
  getAccessRegistry,
  ASSIGN_ROLES_CAPABILITY,
  hasCapability,
  hasAnyCapability,
  isSuperuser,
  type AccessRegistry,
} from './capabilities'
import { attachCapabilityDeclaration, attachOwnerDeclaration } from './declare'

type Asker = Pick<PayloadRequest, 'payload' | 'user'>

/** True if the asker may read other people's records: the superuser, or a registered capability. */
export const canReadOtherUsers = (req: Asker): boolean => {
  const access = getAccessRegistry(req)
  return (
    isSuperuser(access, req.user) ||
    hasAnyCapability(access, req.user, ...access.people.read)
  )
}

/** True if the asker may find other people: whoever reads them, or a registered capability. */
export const canFindOtherUsers = (req: Asker): boolean =>
  canReadOtherUsers(req) ||
  hasAnyCapability(
    getAccessRegistry(req),
    req.user,
    ...getAccessRegistry(req).people.find,
  )

const canUpdateOtherUsers = (access: AccessRegistry, user: unknown): boolean =>
  isSuperuser(access, user) ||
  hasAnyCapability(access, user, ...access.people.edit)

/** `users.create`: whoever creates accounts for people. */
export const canCreateUsers: Access = attachCapabilityDeclaration(
  ({ req }) => {
    if (!req.user) return false
    const access = getAccessRegistry(req)
    return (
      isSuperuser(access, req.user) ||
      hasAnyCapability(access, req.user, ...access.people.create)
    )
  },
  (access) => [...access.people.create],
)

/** `users.read`: whoever finds people reads the collection; anyone else, their own document. */
export const canReadUsers: Access = attachOwnerDeclaration(
  ({ req }) => {
    if (!req.user) return false
    if (canFindOtherUsers(req)) return true
    return { id: { equals: req.user.id } }
  },
  (access) => [...access.people.find],
)

/** `users.update`: whoever edits people changes any record; anyone else, their own document. */
export const canUpdateUsers: Access = attachOwnerDeclaration(
  ({ req }) => {
    if (!req.user) return false
    if (canUpdateOtherUsers(getAccessRegistry(req), req.user)) return true
    return { id: { equals: req.user.id } }
  },
  (access) => [...access.people.edit],
)

const isOwn = (
  user: null | undefined | { id: number | string },
  id: unknown,
  doc: unknown,
): boolean => {
  const owner = id ?? (doc as { id?: unknown } | undefined)?.id
  return (
    Boolean(user) &&
    (typeof owner === 'string' || typeof owner === 'number') &&
    String(owner) === String(user!.id)
  )
}

/**
 * The read rule on every field of `users` that is not a find field: the
 * person themselves, or whoever reads people. Asked with no document (a
 * `where`, a column list) it answers for other people's records.
 */
export const canReadPersonField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) || canReadOtherUsers(req)

/** The write rule on every field of `users` that is not an edit field: the person themselves, or the superuser. */
export const canWritePersonField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) || isSuperuser(getAccessRegistry(req), req.user)

/**
 * The create rule on every field of `users` that is not a create field: the
 * superuser, so what proves who a person is cannot be typed in with the account.
 */
export const canCreatePersonField: FieldAccess = ({ req }) =>
  isSuperuser(getAccessRegistry(req), req.user)

/** `grants` is the account's, not the person's: its holder and whoever assigns roles. */
export const canReadGrantsField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) ||
  hasCapability(getAccessRegistry(req), req.user, ASSIGN_ROLES_CAPABILITY)

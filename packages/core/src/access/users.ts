import type { Access, FieldAccess, PayloadRequest } from 'payload'

import {
  accessOf,
  ASSIGN_ROLES_CAPABILITY,
  userCan,
  userCanAny,
  userIsSuperuser,
  type AccessRegistry,
} from './capabilities'
import { capabilityAccess, ownerAccess } from './declare'

type Asker = Pick<PayloadRequest, 'payload' | 'user'>

/** True if the asker may read other people's records: the superuser, or a registered capability. */
export const userCanReadUsers = (req: Asker): boolean => {
  const access = accessOf(req)
  return (
    userIsSuperuser(access, req.user) ||
    userCanAny(access, req.user, ...access.people.read)
  )
}

/** True if the asker may find other people: whoever reads them, or a registered capability. */
export const userCanFindUsers = (req: Asker): boolean =>
  userCanReadUsers(req) ||
  userCanAny(accessOf(req), req.user, ...accessOf(req).people.find)

const userCanEditUsers = (access: AccessRegistry, user: unknown): boolean =>
  userIsSuperuser(access, user) ||
  userCanAny(access, user, ...access.people.edit)

const userCanCreateUsers = (access: AccessRegistry, user: unknown): boolean =>
  userIsSuperuser(access, user) ||
  userCanAny(access, user, ...access.people.create)

/** `users.create`: whoever creates accounts for people. */
export const createUsers: Access = capabilityAccess(
  ({ req }) => Boolean(req.user) && userCanCreateUsers(accessOf(req), req.user),
  (access) => [...access.people.create],
)

/** `users.read`: whoever finds people reads the collection; anyone else, their own document. */
export const readUsers: Access = ownerAccess(
  ({ req }) => {
    if (!req.user) return false
    if (userCanFindUsers(req)) return true
    return { id: { equals: req.user.id } }
  },
  (access) => [...access.people.find],
)

/** `users.update`: whoever edits people changes any record; anyone else, their own document. */
export const updateUsers: Access = ownerAccess(
  ({ req }) => {
    if (!req.user) return false
    if (userCanEditUsers(accessOf(req), req.user)) return true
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
export const readPersonField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) || userCanReadUsers(req)

/** The write rule on every field of `users` that is not an edit field: the person themselves, or the superuser. */
export const writePersonField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) || userIsSuperuser(accessOf(req), req.user)

/**
 * The create rule on every field of `users` that is not a create field: the
 * superuser, so what proves who a person is cannot be typed in with the account.
 */
export const createPersonField: FieldAccess = ({ req }) =>
  userIsSuperuser(accessOf(req), req.user)

/** `grants` is the account's, not the person's: its holder and whoever assigns roles. */
export const readGrantsField: FieldAccess = ({ doc, id, req }) =>
  isOwn(req.user, id, doc) ||
  userCan(accessOf(req), req.user, ASSIGN_ROLES_CAPABILITY)

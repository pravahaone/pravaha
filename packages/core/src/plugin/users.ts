import type { Config, Field, FieldAccess, UnnamedGroupField } from 'payload'
import { fieldAffectsData } from 'payload/shared'

import { restrictAuthorshipToStaff } from '@pravahaone/shared/payload'

import {
  canCreatePersonField,
  canReadPersonField,
  canReadOtherUsers,
  canWritePersonField,
} from '../access/users'
import { USERS_SLUG } from '../slugs'
import { requirePravahaRegistry } from './registry'

/**
 * Declares which capabilities find and read people, and what a finder is
 * shown; the profile module does, and a site may add a find field of its
 * own. It only adds: nothing registered is taken back.
 */
export const registerUsersAccess = (
  config: Config,
  {
    create = [],
    createFields = [],
    edit = [],
    editFields = [],
    find = [],
    findFields = [],
    read = [],
  }: {
    create?: readonly string[]
    createFields?: readonly string[]
    edit?: readonly string[]
    editFields?: readonly string[]
    find?: readonly string[]
    findFields?: readonly string[]
    read?: readonly string[]
  },
): Config => {
  const { people } = requirePravahaRegistry(config).access
  for (const capability of find) people.find.add(capability)
  for (const capability of read) people.read.add(capability)
  for (const field of findFields) people.findFields.add(field)
  for (const capability of edit) people.edit.add(capability)
  for (const field of editFields) people.editFields.add(field)
  for (const capability of create) people.create.add(capability)
  for (const field of createFields) people.createFields.add(field)
  return config
}

const both =
  (own: FieldAccess, also: FieldAccess): FieldAccess =>
  async (args) =>
    Boolean(await own(args)) && Boolean(await also(args))

/**
 * Returns whether a field only arranges others on the form and holds no data
 * of its own.
 */
const arranges = (
  field: Field,
): field is
  | Extract<Field, { type: 'collapsible' | 'row' }>
  | UnnamedGroupField =>
  field.type === 'row' ||
  field.type === 'collapsible' ||
  (field.type === 'group' && !fieldAffectsData(field))

type Lists = {
  createFields: Set<string>
  editFields: Set<string>
  findFields: Set<string>
}

const applyFieldAccess = (fields: Field[], lists: Lists): Field[] =>
  fields.map((field) => {
    if (arranges(field)) {
      return { ...field, fields: applyFieldAccess(field.fields, lists) }
    }
    if (field.type === 'tabs') {
      return {
        ...field,
        tabs: field.tabs.map((tab) =>
          // A named tab holds its fields under its name and takes no access
          // of its own, so the rule goes on what is inside it either way.
          ({ ...tab, fields: applyFieldAccess(tab.fields, lists) }),
        ),
      }
    }
    // Nothing to read: a button, a panel.
    if (!fieldAffectsData(field)) return field
    const access = (field.access ?? {}) as {
      create?: FieldAccess
      read?: FieldAccess
      update?: FieldAccess
    }
    // A rule the field already had stays, and only narrows.
    const read = lists.findFields.has(field.name)
      ? access.read
      : access.read
        ? both(access.read, canReadPersonField)
        : canReadPersonField
    const update = lists.editFields.has(field.name)
      ? access.update
      : access.update
        ? both(access.update, canWritePersonField)
        : canWritePersonField
    const create = lists.createFields.has(field.name)
      ? access.create
      : access.create
        ? both(access.create, canCreatePersonField)
        : canCreatePersonField
    return {
      ...field,
      access: {
        ...field.access,
        ...(create ? { create } : {}),
        ...(read ? { read } : {}),
        ...(update ? { update } : {}),
      },
    } as Field
  })

/**
 * Puts, once every plugin has run, the person's read rule on every field of
 * `users` that is not a find field, the person's write rule on every field
 * that is not an edit field, and the create rule on every field that is not
 * a create field. It is done here rather than field by field so a forgotten
 * field fails closed: a field a module or a site adds later is hidden from a
 * finder, and out of an editor's reach, unless somebody lists it.
 */
export const applyUsersFieldAccess = (config: Config): void => {
  const users = config.collections?.find(
    (collection) => collection.slug === USERS_SLUG,
  )
  if (!users) return
  const { createFields, editFields, findFields } =
    requirePravahaRegistry(config).access.people
  // Payload adds `createdBy` and `updatedBy` after every plugin, with no read
  // rule: given here, who made or changed an account is for whoever reads
  // people.
  const { fields } = restrictAuthorshipToStaff(users, ({ req }) =>
    canReadOtherUsers(req),
  )
  users.fields = applyFieldAccess(fields, {
    createFields,
    editFields,
    findFields,
  })
}

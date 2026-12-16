import type { FieldAccess } from 'payload'

import { getAccessRegistry, hasAnyCapability } from './capabilities'
import { attachCapabilityDeclaration } from './declare'
import type { BooleanAccess } from './types'

/**
 * Returns a collection or global access rule that allows whoever has any of
 * `capabilities`: `read: can('store.manageOrders')`, or
 * `can('hall.desk', 'hall.bookings')`. It answers true or false and never
 * returns a query.
 */
export const can = (...capabilities: readonly string[]): BooleanAccess =>
  attachCapabilityDeclaration(
    ({ req }) =>
      hasAnyCapability(getAccessRegistry(req), req.user, ...capabilities),
    capabilities,
  )

/**
 * Returns a field access rule that allows whoever has any of `capabilities`.
 *
 * Needed on `users`, where an account holder reads their own document: a
 * field there that only a role holder should see reaches the browser through
 * `/api/users/me` unless it has this rule. Payload drops a field the caller
 * may not read rather than throwing. Name the narrowest capability whose
 * holder needs the field.
 */
export const canFieldLevel = (
  ...capabilities: readonly string[]
): FieldAccess =>
  attachCapabilityDeclaration(
    ({ req }) =>
      hasAnyCapability(getAccessRegistry(req), req.user, ...capabilities),
    capabilities,
  )

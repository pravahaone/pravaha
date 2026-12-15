import type { FieldAccess } from 'payload'

import { getAccessRegistry, hasAnyCapability } from './capabilities'
import { attachCapabilityDeclaration } from './declare'
import type { BooleanAccess } from './types'

/**
 * Collection or global access by capability: `read: can('store.manageOrders')`,
 * or any of several, `can('hall.desk', 'hall.bookings')`. A question about
 * the person alone; it never narrows a result set.
 */
export const can = (...capabilities: readonly string[]): BooleanAccess =>
  attachCapabilityDeclaration(
    ({ req }) =>
      hasAnyCapability(getAccessRegistry(req), req.user, ...capabilities),
    capabilities,
  )

/**
 * Field level: readable, or writable, by a capability (or any of several).
 *
 * Load-bearing on `users`, where an account holder reads their own document:
 * anything on it that only someone with a job should see needs this at the
 * field level or it reaches the browser through `/api/users/me`. Payload
 * drops a field the caller may not read rather than erroring, so it fails
 * closed. Name the narrowest capability whose holder needs the field.
 */
export const canFieldLevel = (
  ...capabilities: readonly string[]
): FieldAccess =>
  attachCapabilityDeclaration(
    ({ req }) =>
      hasAnyCapability(getAccessRegistry(req), req.user, ...capabilities),
    capabilities,
  )

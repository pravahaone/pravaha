import type { Payload } from 'payload'

import { accessOf, rolesHeld, SUPERUSER_ROLE } from '../access'
import { bootstrapAdminEmails } from '../env'
import { GRANT_SUPERUSER_CONTEXT } from './grants'

/**
 * Grant `core:superuser` on boot to the accounts in `BOOTSTRAP_ADMIN_EMAILS`.
 * An account starts with no role and the superuser's is never granted from the
 * panel, so the first superuser is named here; a
 * serverless deploy has no shell to run `users:grant-role` in. It elevates
 * existing accounts and never creates one, so credentials stay with the auth
 * module.
 *
 * It runs on every boot and is idempotent, so it is break-glass as well as
 * bootstrap, and a grant ended in the admin UI is made again at the next
 * deploy: the variable states who is a superuser, so remove someone from it,
 * then end their grant. Whoever can set environment variables can make
 * themselves a superuser, so the variable sits in the database credentials'
 * trust tier. Writes go through the Local API, past the field access on
 * `grants`, and say on their `context` that they may grant the role.
 */
export const bootstrapAdmins = async (payload: Payload): Promise<void> => {
  for (const email of bootstrapAdminEmails()) {
    try {
      const { docs } = await payload.find({
        collection: 'users',
        depth: 0,
        limit: 1,
        pagination: false,
        where: { email: { equals: email } },
        overrideAccess: true,
      })

      const user = docs[0]

      if (!user) {
        payload.logger.warn(
          { email },
          'bootstrap admins: no account yet; it is granted on the first boot after that person signs up',
        )
        continue
      }

      // Whoever signed up first with the address may not own it: the grant
      // waits until the address is proven (a site without verification has
      // no such field).
      if ('emailVerified' in user && user.emailVerified !== true) {
        payload.logger.warn(
          { email },
          'bootstrap admins: the address is not verified yet; it is granted on the first boot after it is',
        )
        continue
      }

      // Held, whether or not it is in force yet: a superuser who has not
      // enrolled in two-step verification is not granted it again.
      if (
        rolesHeld(accessOf(payload), user).some(
          (role) => role.key === SUPERUSER_ROLE,
        )
      ) {
        continue
      }

      const grants = Array.isArray(user.grants) ? user.grants : []

      await payload.update({
        collection: 'users',
        id: user.id,
        data: {
          grants: [
            ...grants,
            { note: 'BOOTSTRAP_ADMIN_EMAILS', role: SUPERUSER_ROLE },
          ],
        } as never,
        context: {
          disableAutoTranslate: true,
          [GRANT_SUPERUSER_CONTEXT]: true,
        },
        depth: 0,
        overrideAccess: true,
      })

      payload.logger.info(
        { email },
        'bootstrap admins: granted core:superuser from BOOTSTRAP_ADMIN_EMAILS; to undo it, remove the address from the variable and end the grant',
      )
    } catch (err) {
      // A failure here locks someone out of the panel; a throw would take the site down.
      payload.logger.error(
        { email, err },
        'bootstrap admins: failed while promoting',
      )
    }
  }
}

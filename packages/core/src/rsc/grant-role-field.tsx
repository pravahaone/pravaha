import type { TextFieldServerProps } from 'payload'

import { getAccessRegistry } from '../access'
import { GrantRoleSelect } from '../client/grant-role-select'
import { getDescribedRoles } from './describe'

/**
 * The `role` field of a grant in the users form: a select among the roles
 * the site declares and has on, each shown with what it is for and what it
 * may do. It is a server component because the declarations live on the
 * server. The superuser's role is not offered, since it is granted from a
 * shell. The field's hook, not this select, decides what a grant may be.
 */
export const GrantRoleField = ({
  i18n,
  path,
  payload,
  readOnly,
}: TextFieldServerProps) => {
  const access = getAccessRegistry(payload)
  return (
    <GrantRoleSelect
      enforceTwoFactor={access.enforceTwoFactor}
      path={path}
      readOnly={Boolean(readOnly)}
      roles={getDescribedRoles(access, i18n.language)}
    />
  )
}

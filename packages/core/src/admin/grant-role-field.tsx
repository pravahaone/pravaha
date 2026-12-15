import type { TextFieldServerProps } from 'payload'

import { getAccessRegistry } from '../access'
import { GrantRoleSelect } from '../client/grant-role-select'
import { getDescribedRoles } from './describe'

/**
 * The `role` of a grant, in the users form: a choice among the roles this
 * site declares and has on, each with what it is for and what it may do
 * beside it, in place of a text box. A server
 * component, because the declarations live on the server; it hands them to
 * the select. The superuser's role is not offered (it is granted from a
 * shell), and a role that is off is not either. What the form offers is a
 * convenience: the field's hook decides what a grant may be.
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

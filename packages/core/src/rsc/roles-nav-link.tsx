import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { translateOnServer } from '../translations/labels'

/** The Roles view's place in the panel's navigation, under the collections. */
export const RolesNavLink = ({ i18n, payload }: ServerProps) => (
  <a
    className="nav__link"
    href={formatAdminURL({
      adminRoute: payload.config.routes.admin,
      path: '/roles',
    })}
    id="nav-roles"
  >
    <span className="nav__link-label">
      {translateOnServer(i18n, 'core:roles.roles')}
    </span>
  </a>
)

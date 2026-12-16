import type { Config, Widget } from 'payload'

import {
  getAccessRegistry,
  MEDIA_MANAGE_CAPABILITY,
  hasAnyCapability,
} from '../access'
import { createTranslatedLabel } from '../translations/labels'

/** The slug the roles widget is registered under. */
const ROLES_WIDGET = 'pravaha-roles'

/** The roles widget: what each role held is for, and where it works. */
const rolesWidget: Widget = {
  Component: '@pravahaone/core/admin#RoleDashboard',
  label: createTranslatedLabel('core:roles.dashboardHeading'),
  minWidth: 'medium',
  slug: ROLES_WIDGET,
}

/**
 * Returns the config with the admin dashboard's widgets and the layout a
 * person starts with: the
 * roles widget first, then Payload's own collections and recent activity,
 * and the alt-text health widget for whoever manages the media library,
 * who can act on what it lists. A layout a site sets is left as it
 * is, and a person's own arrangement is theirs. Above them all, the nudges
 * modules register (`registerAdminNudges`), first of what renders there.
 */
export const withPravahaDashboard = (
  config: Config,
  altTextHealth: boolean,
): Config => {
  const dashboard = config.admin?.dashboard
  return {
    ...config,
    admin: {
      ...config.admin,
      components: {
        ...config.admin?.components,
        beforeDashboard: [
          '@pravahaone/core/admin#AdminNudges',
          ...(config.admin?.components?.beforeDashboard ?? []),
        ],
      },
      dashboard: {
        ...dashboard,
        defaultLayout:
          dashboard?.defaultLayout ??
          (({ req }) =>
            [
              { widgetSlug: ROLES_WIDGET, width: 'full' },
              { widgetSlug: 'collections', width: 'full' },
              { widgetSlug: 'activity', width: 'small' },
              ...(altTextHealth &&
              hasAnyCapability(
                getAccessRegistry(req),
                req.user,
                MEDIA_MANAGE_CAPABILITY,
              )
                ? [{ widgetSlug: 'alt-text-health', width: 'full' }]
                : []),
            ] as never),
        widgets: [...(dashboard?.widgets ?? []), rolesWidget],
      },
    },
  }
}

import { Gutter, SetStepNav } from '@payloadcms/ui'
import { DefaultTemplate } from '@payloadcms/ui/rsc'
import { formatDate } from '@payloadcms/ui/shared'
import type { AdminViewServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { getSiteTimezone } from '@pravahaone/shared'

import {
  getAccessRegistry,
  PANEL_CAPABILITY,
  getRolesHeld,
  hasCapability,
  isSuperuser,
} from '../access'
import { requirePravahaRegistry } from '../plugin/registry'
import { USERS_SLUG } from '../slugs'
import type { CoreTranslationKeys } from '../translations'
import { translateOnServer } from '../translations/labels'
import { getDescribedRoles } from './describe'
import { getHeadingStyle, muted, RoleCard, stack } from './role-card'

type Holder = { email: string; id: number | string; until: null | string }

/**
 * The admin's **Roles** view: every role this site
 * declares, on or off, what it is for, what it grants capability by
 * capability, whether it opens the panel and asks for two-step
 * verification, and, for a superuser, who holds it and until when. It is
 * read from what the checks run on and offers nothing to change: what a
 * role grants is code, and who holds one is changed on the account.
 */
export const RolesView = async ({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) => {
  const { permissions, req, visibleEntities } = initPageResult
  const { i18n, payload, user } = req
  // A grant's end as Payload's own date cells show a date, on the site's clock.
  const day = (iso: string) =>
    formatDate({
      date: iso,
      i18n,
      pattern: payload.config.admin.dateFormat,
      timezone: getSiteTimezone(payload),
    })
  const t = (
    key: CoreTranslationKeys,
    vars?: Record<string, number | string>,
  ) => translateOnServer(i18n, key, vars)
  const adminRoute = payload.config.routes.admin

  const access = getAccessRegistry(req)
  if (!hasCapability(access, user, PANEL_CAPABILITY)) {
    return (
      <Gutter>
        <p>{t('core:roles.forPanelPeople')}</p>
      </Gutter>
    )
  }

  const superuser = isSuperuser(access, user)
  const { enforceTwoFactor } = access
  const registry = requirePravahaRegistry(payload.config)
  const roles = getDescribedRoles(access, i18n.language)

  const holders = new Map<string, Holder[]>()
  if (superuser) {
    const { docs } = await payload.find({
      collection: USERS_SLUG,
      depth: 0,
      pagination: false,
      overrideAccess: true,
      req,
      where: { 'grants.role': { exists: true } },
    })
    for (const doc of docs) {
      const inForce = new Set(getRolesHeld(access, doc).map((role) => role.key))
      const grants = (doc as { grants?: { role?: string; until?: string }[] })
        .grants
      for (const grant of grants ?? []) {
        if (!grant.role || !inForce.has(grant.role)) continue
        const list = holders.get(grant.role) ?? []
        list.push({ email: doc.email, id: doc.id, until: grant.until ?? null })
        holders.set(grant.role, list)
      }
    }
  }

  const modules = [...new Set(roles.map((role) => role.module))]
  const reported = [...registry.defaultAccess.reported.entries()]

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={initPageResult.locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <SetStepNav nav={[{ label: t('core:roles.roles') }]} />
      <Gutter>
        <h1
          style={{ ...getHeadingStyle('large'), marginBlock: '1.5rem 0.75rem' }}
        >
          {t('core:roles.roles')}
        </h1>
        <p style={{ ...muted, maxWidth: '60rem' }}>
          {t('core:roles.intro')}{' '}
          {enforceTwoFactor
            ? t('core:roles.twoFactorEnforced')
            : t('core:roles.twoFactorNotEnforced')}{' '}
          {t('core:roles.denyByDefaultIn')}{' '}
          <code>{registry.config.access.denyByDefault}</code>{' '}
          {t('core:roles.denyByDefaultMode')}
        </p>

        {modules.map((module) => (
          <section key={module} style={{ marginBlock: '2rem' }}>
            <h2
              style={{
                ...getHeadingStyle('medium'),
                marginBlockEnd: '0.75rem',
                textTransform: 'capitalize',
              }}
            >
              {module}
            </h2>
            <div style={stack}>
              {roles
                .filter((role) => role.module === module)
                .map((role) => (
                  <RoleCard
                    enforceTwoFactor={enforceTwoFactor}
                    key={role.key}
                    role={role}
                    t={t}
                  >
                    {superuser ? (
                      <p style={{ marginBlock: '0.8rem 0' }}>
                        <strong>{t('core:roles.heldBy')}</strong>{' '}
                        {(holders.get(role.key) ?? []).length === 0
                          ? t('core:roles.nobody')
                          : (holders.get(role.key) ?? []).map(
                              (holder, index) => (
                                <span key={`${holder.id}-${index}`}>
                                  {index > 0 ? ', ' : ''}
                                  <a
                                    href={formatAdminURL({
                                      adminRoute,
                                      path: `/collections/${USERS_SLUG}/${holder.id}`,
                                    })}
                                  >
                                    {holder.email}
                                  </a>
                                  {holder.until
                                    ? t('core:roles.untilDay', {
                                        day: day(holder.until),
                                      })
                                    : ''}
                                </span>
                              ),
                            )}
                      </p>
                    ) : null}
                  </RoleCard>
                ))}
            </div>
          </section>
        ))}

        {superuser && reported.length > 0 ? (
          <section style={{ marginBlock: '2rem' }}>
            <h2
              style={{
                ...getHeadingStyle('medium'),
                marginBlockEnd: '0.75rem',
              }}
            >
              {t('core:roles.denyByDefaultHeading')}
            </h2>
            <p style={muted}>{t('core:roles.denyByDefaultReport')}</p>
            <ul>
              {reported.map(([line, count]) => (
                <li key={line}>
                  {line} <span style={muted}>×{count}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </Gutter>
    </DefaultTemplate>
  )
}

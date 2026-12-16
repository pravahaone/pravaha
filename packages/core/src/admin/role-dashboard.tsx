import { getTranslation } from '@payloadcms/translations'
import { formatDate } from '@payloadcms/ui/shared'
import type { Payload, PayloadRequest, WidgetServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { getSiteTimezone } from '@pravahaone/shared'

import {
  getAccessRegistry,
  getRolesHeld,
  getRolesInForce,
  isSuperuser,
  type GrantRow,
  type RoleDeclaration,
} from '../access'
import { getWords } from '../access/capabilities'
import { getConfigWarnings, describeConfig } from '../env'
import { requirePravahaRegistry } from '../plugin/registry'
import { USERS_SLUG } from '../slugs'
import type { CoreTranslationKeys } from '../translations'
import { translateOnServer } from '../translations/labels'
import { describeRole, getModules } from './describe'
import { card, getHeadingStyle, muted, RoleCard, stack } from './role-card'

const SOON_DAYS = 14
const DAY = 24 * 60 * 60 * 1000

/**
 * Returns a collection's or a global's label as the admin panel shows it,
 * through Payload's own `getTranslation` (a string, a record by language, or a
 * plugin's `tr()` function), and the slug where it gives none.
 */
const getFieldLabel = (
  label: unknown,
  fallback: string,
  i18n: PayloadRequest['i18n'],
): string => {
  const text = label
    ? getTranslation(label as Parameters<typeof getTranslation>[0], i18n)
    : undefined
  return typeof text === 'string' && text ? text : fallback
}

/**
 * Returns every grant that lapses within `SOON_DAYS`, soonest first. It is
 * outside the component's body because it reads the clock.
 */
const grantsEndingSoon = async (
  payload: Payload,
): Promise<{ email: string; role: string; until: string }[]> => {
  const now = Date.now()
  const horizon = now + SOON_DAYS * DAY
  const { docs } = await payload.find({
    collection: USERS_SLUG,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    where: {
      and: [
        { 'grants.until': { greater_than: new Date(now).toISOString() } },
        { 'grants.until': { less_than: new Date(horizon).toISOString() } },
      ],
    },
  })
  const ending: { email: string; role: string; until: string }[] = []
  for (const doc of docs) {
    const grants = (doc as { grants?: GrantRow[] | null }).grants ?? []
    for (const grant of grants) {
      if (!grant.role || !grant.until) continue
      const at = Date.parse(grant.until)
      if (at > now && at < horizon) {
        ending.push({ email: doc.email, role: grant.role, until: grant.until })
      }
    }
  }
  return ending.sort((x, y) => x.until.localeCompare(y.until))
}

/**
 * The admin dashboard's roles widget, made from the roles of whoever signed
 * in: each role held says what it is for and links to what it works on that
 * this person may read. A superuser sees the boot report's warnings and the
 * grants about to end. It offers no act that writes.
 */
export const RoleDashboard = async ({
  permissions,
  req,
  user,
}: WidgetServerProps) => {
  if (!user) return null
  const { i18n, payload } = req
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
  const registry = requirePravahaRegistry(payload.config)
  const access = getAccessRegistry(req)
  const { enforceTwoFactor } = access

  const inForce = getRolesInForce(access, user)
  const waiting = getRolesHeld(access, user).filter(
    (role) => !inForce.some((held) => held.key === role.key),
  )
  const untilOf = new Map(
    ((user as { grants?: GrantRow[] | null }).grants ?? [])
      .filter((grant) => grant.role && grant.until)
      .map((grant) => [grant.role as string, grant.until as string]),
  )

  /** Returns what a role works on, among what this person may read. */
  const entryPoints = (role: RoleDeclaration) => {
    const modules = new Set(getModules(role))
    const collections = [...registry.defaultAccess.collections.entries()]
      .filter(
        ([slug, entry]) =>
          modules.has(entry.module) && permissions?.collections?.[slug]?.read,
      )
      .map(([slug]) => {
        // Indexed by string: the app's generated types narrow this to its
        // own slugs, and this package is compiled in every app.
        const config = (
          payload.collections as Record<
            string,
            (typeof payload.collections)[keyof typeof payload.collections]
          >
        )[slug]?.config
        return {
          href: formatAdminURL({ adminRoute, path: `/collections/${slug}` }),
          hidden: Boolean(config?.admin?.hidden),
          label: getFieldLabel(config?.labels?.plural, slug, i18n),
        }
      })
    const globals = [...registry.defaultAccess.globals.entries()]
      .filter(
        ([slug, entry]) =>
          modules.has(entry.module) && permissions?.globals?.[slug]?.read,
      )
      .map(([slug]) => {
        const config = payload.config.globals.find(
          (global) => global.slug === slug,
        )
        return {
          href: formatAdminURL({ adminRoute, path: `/globals/${slug}` }),
          hidden: Boolean(config?.admin?.hidden),
          label: getFieldLabel(config?.label, slug, i18n),
        }
      })
    return [...collections, ...globals]
      .filter((entry) => !entry.hidden)
      .sort((a, b) => a.label.localeCompare(b.label))
  }

  const superuser = isSuperuser(access, user)
  const warnings = superuser
    ? getConfigWarnings(describeConfig(registry.describers))
    : []
  const ending = superuser ? await grantsEndingSoon(payload) : []

  return (
    <div data-role-dashboard style={{ ...stack, marginBlockEnd: '2rem' }}>
      <header>
        <h2 style={{ ...getHeadingStyle('medium'), marginBlockEnd: '0.3rem' }}>
          {t('core:roles.dashboardHeading')}
        </h2>
        <p style={{ ...muted, margin: 0 }}>
          {t('core:roles.fromRoles')}{' '}
          <a href={formatAdminURL({ adminRoute, path: '/roles' })}>
            {t('core:roles.everyRole')}
          </a>{' '}
          {t('core:roles.saysWhat')}
        </p>
      </header>

      {waiting.length > 0 ? (
        <section data-roles-waiting style={card}>
          <strong>
            {t('core:roles.notInForce', {
              roles: waiting
                .map((role) => getWords(role.label, i18n.language))
                .join(', '),
            })}
          </strong>{' '}
          {waiting.length === 1
            ? t('core:roles.waitingOne')
            : t('core:roles.waitingMany')}
        </section>
      ) : null}

      {inForce.length === 0 && waiting.length === 0 ? (
        <p style={card}>{t('core:roles.holdsNoRole')}</p>
      ) : null}

      {inForce.map((role) => {
        const links = superuser ? [] : entryPoints(role)
        const until = untilOf.get(role.key)
        return (
          <RoleCard
            enforceTwoFactor={enforceTwoFactor}
            key={role.key}
            role={describeRole(access, role, i18n.language)}
            t={t}
          >
            {until ? (
              <p style={{ marginBlock: '0.8rem 0' }}>
                {t('core:roles.yoursUntil')} <strong>{day(until)}</strong>.
              </p>
            ) : null}
            {links.length > 0 ? (
              <p style={{ marginBlock: '0.8rem 0' }}>
                <strong>{t('core:roles.whereItWorks')}</strong>{' '}
                {links.map((link, index) => (
                  <span key={link.href}>
                    {index > 0 ? ' · ' : ''}
                    <a href={link.href}>{link.label}</a>
                  </span>
                ))}
              </p>
            ) : null}
          </RoleCard>
        )
      })}

      {superuser ? (
        <section data-site-state style={card}>
          <h3 style={{ ...getHeadingStyle('small'), marginBlockEnd: '0.6rem' }}>
            {t('core:roles.siteState')}
          </h3>
          {warnings.length === 0 ? (
            <p style={{ margin: 0 }}>{t('core:roles.bootReportClean')}</p>
          ) : (
            <ul
              style={{
                listStyle: 'disc',
                margin: 0,
                paddingInlineStart: '1.2rem',
              }}
            >
              {warnings.map((warning, index) => (
                <li key={index}>
                  {warning.envVar ? <code>{warning.envVar}</code> : null}{' '}
                  {warning.message}
                </li>
              ))}
            </ul>
          )}
          <p style={{ marginBlock: '0.8rem 0' }}>
            <strong>{t('core:roles.grantsEnding', { days: SOON_DAYS })}</strong>{' '}
            {ending.length === 0
              ? t('core:roles.none')
              : ending
                  .map(
                    (grant) =>
                      `${grant.email}, ${grant.role}, ${day(grant.until)}`,
                  )
                  .join('; ')}
          </p>
        </section>
      ) : null}
    </div>
  )
}

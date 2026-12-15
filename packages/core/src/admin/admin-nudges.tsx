import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { getAdminNudges, type AdminNudge } from '../plugin/nudges'
import type { CoreTranslationKeys } from '../translations'
import { translateOnServer } from '../translations/labels'
import { card, getHeadingStyle, muted, stack } from './role-card'

const list = {
  display: 'grid',
  gap: '0.6rem',
  margin: 0,
  paddingInlineStart: 0,
}

/** One nudge: its title, a link where it names where to act, and its sentences. */
const NudgeRow = ({
  adminRoute,
  doneLabel,
  nudge,
}: {
  adminRoute: string
  doneLabel: string
  nudge: AdminNudge
}) => (
  <li style={{ listStyle: 'none' }}>
    <span aria-hidden style={{ ...muted, marginInlineEnd: '0.5rem' }}>
      {nudge.kind === 'step' ? (nudge.done ? '☑' : '☐') : '•'}
    </span>
    {nudge.href && !nudge.done ? (
      <a
        href={formatAdminURL({ adminRoute, path: nudge.href })}
        style={{ textDecoration: 'underline' }}
      >
        {nudge.title}
      </a>
    ) : (
      <span style={nudge.done ? muted : undefined}>{nudge.title}</span>
    )}
    {nudge.done ? (
      <span style={{ ...muted, marginInlineStart: '0.5rem' }}>{doneLabel}</span>
    ) : null}
    {!nudge.done && nudge.details && nudge.details.length > 0 ? (
      <ul
        style={{
          ...muted,
          margin: '0.25rem 0 0',
          paddingInlineStart: '1.75rem',
        }}
      >
        {nudge.details.map((detail) => (
          <li key={detail}>{detail}</li>
        ))}
      </ul>
    ) : null}
  </li>
)

/**
 * Above the dashboard, for whoever may act on them: what needs attention
 * now, and the steps of setting the site up, done and not, with how far
 * along they are. It stands above the widgets rather than among them
 * because a person's saved layout never takes up a widget added later,
 * and what is wrong must reach them. Nothing at all once every step is
 * done and nothing needs attention.
 */
export const AdminNudges = async ({ i18n, payload, user }: ServerProps) => {
  if (!user) return null
  const t = (
    key: CoreTranslationKeys,
    vars?: Record<string, number | string>,
  ) => translateOnServer(i18n, key, vars)
  const nudges = await getAdminNudges({ i18n, payload, user })
  const required = nudges.filter(
    (nudge) => nudge.kind === 'required' && !nudge.done,
  )
  const steps = nudges.filter((nudge) => nudge.kind === 'step')
  const done = steps.filter((step) => step.done).length
  if (required.length === 0 && done === steps.length) return null
  const adminRoute = payload.config.routes.admin
  const doneLabel = t('core:nudges.done')

  return (
    <div data-admin-nudges style={{ ...stack, marginBlockEnd: '2rem' }}>
      {required.length > 0 ? (
        <section
          data-nudges-required
          style={{ ...card, borderColor: 'var(--color-border-warning)' }}
        >
          <h2
            style={{ ...getHeadingStyle('small'), marginBlockEnd: '0.75rem' }}
          >
            {t('core:nudges.requiredHeading')}
          </h2>
          <ul style={list}>
            {required.map((nudge) => (
              <NudgeRow
                adminRoute={adminRoute}
                doneLabel={doneLabel}
                key={nudge.id}
                nudge={nudge}
              />
            ))}
          </ul>
        </section>
      ) : null}
      {done < steps.length ? (
        <details data-nudges-steps open style={card}>
          <summary style={{ cursor: 'pointer' }}>
            <h2 style={{ ...getHeadingStyle('small'), display: 'inline' }}>
              {t('core:nudges.stepsHeading')}
            </h2>
            <span style={{ ...muted, marginInlineStart: '0.75rem' }}>
              {t('core:nudges.progress', { done, total: steps.length })}
            </span>
          </summary>
          <progress
            max={steps.length}
            style={{ inlineSize: '100%', marginBlock: '0.75rem' }}
            value={done}
          />
          <ul style={list}>
            {steps.map((nudge) => (
              <NudgeRow
                adminRoute={adminRoute}
                doneLabel={doneLabel}
                key={nudge.id}
                nudge={nudge}
              />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  )
}

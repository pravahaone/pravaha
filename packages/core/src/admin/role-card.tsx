import type { CSSProperties, ReactNode } from 'react'

import type { CoreTranslationKeys } from '../translations'
import type { DescribedRole } from './describe'

/**
 * The translation function for core's messages, as the server component that
 * renders the card holds it.
 */
export type CoreTr = (
  key: CoreTranslationKeys,
  vars?: Record<string, number | string>,
) => string

/**
 * The card's style. The admin panel is Payload's, so these styles use its CSS
 * variables and nothing else: no stylesheet to load, and the panel's light
 * and dark themes apply.
 */
export const card: CSSProperties = {
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-medium)',
  padding: '1rem 1.25rem',
}

export const muted: CSSProperties = { color: 'var(--color-text-secondary)' }

/**
 * Returns Payload's own heading style for `size`, since the admin panel
 * resets `h1`–`h3` to body text.
 */
export const getHeadingStyle = (
  size: 'large' | 'medium' | 'small',
): CSSProperties => ({
  fontFamily: `var(--text-heading-${size}-font-family)`,
  fontSize: `var(--text-heading-${size}-font-size)`,
  fontWeight: `var(--text-heading-${size}-font-weight)` as never,
  letterSpacing: `var(--text-heading-${size}-letter-spacing)`,
  lineHeight: `var(--text-heading-${size}-line-height)`,
  margin: 0,
})

export const stack: CSSProperties = { display: 'grid', gap: '1rem' }

const tag = (tone: 'off' | 'on' | 'plain'): CSSProperties => ({
  background:
    tone === 'on'
      ? 'var(--color-bg-success-tertiary)'
      : tone === 'off'
        ? 'var(--color-bg-warning-tertiary)'
        : 'var(--color-bg-tertiary)',
  borderRadius: 'var(--radius-small)',
  color:
    tone === 'on'
      ? 'var(--color-text-success)'
      : tone === 'off'
        ? 'var(--color-text-warning)'
        : 'var(--color-text-secondary)',
  fontSize: 'var(--text-body-small-font-size)',
  padding: '0.1rem 0.5rem',
  whiteSpace: 'nowrap',
})

const Tag = ({
  children,
  tone = 'plain',
}: {
  children: ReactNode
  tone?: 'off' | 'on' | 'plain'
}) => <span style={tag(tone)}>{children}</span>

/**
 * What a role is for and what it may do, as it was declared, in the admin
 * panel's language.
 */
export const RoleCard = ({
  children,
  enforceTwoFactor,
  headingLevel = 3,
  role,
  t,
}: {
  children?: ReactNode
  enforceTwoFactor: boolean
  headingLevel?: 2 | 3
  role: DescribedRole
  t: CoreTr
}) => {
  const Heading = `h${headingLevel}` as 'h2' | 'h3'
  return (
    <section data-role={role.key} style={card}>
      <header
        style={{
          alignItems: 'baseline',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5em',
        }}
      >
        <Heading style={getHeadingStyle('small')}>{role.label}</Heading>
        <code>{role.key}</code>
        <Tag tone={role.enabled ? 'on' : 'off'}>
          {role.enabled ? t('core:roles.tagOn') : t('core:roles.tagOff')}
        </Tag>
        <Tag>
          {role.panel ? t('core:roles.tagPanel') : t('core:roles.tagNoPanel')}
        </Tag>
        {role.twoFactor ? (
          <Tag>
            {t('core:roles.tagTwoFactor')}
            {enforceTwoFactor ? '' : t('core:roles.tagNotEnforced')}
          </Tag>
        ) : null}
        {role.fromShellOnly ? <Tag>{t('core:roles.tagFromShell')}</Tag> : null}
      </header>
      <p style={{ margin: '0.6rem 0' }}>{role.description}</p>
      <ul
        style={{ listStyle: 'disc', margin: 0, paddingInlineStart: '1.2rem' }}
      >
        {role.capabilities.map((capability) => (
          <li key={capability.key}>
            <code>{capability.key}</code>{' '}
            {capability.audience ? (
              <Tag>
                {t('core:roles.tagAudience', { label: capability.audience })}
              </Tag>
            ) : null}{' '}
            <span style={muted}>{capability.description}</span>
          </li>
        ))}
      </ul>
      {children}
    </section>
  )
}

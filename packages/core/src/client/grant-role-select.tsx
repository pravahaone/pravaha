'use client'

import { SelectInput, useField, useTranslation } from '@payloadcms/ui'

import type { DescribedRole } from '../admin/describe'
import type { CoreTranslationKeys, CoreTranslations } from '../translations'

/**
 * The select `GrantRoleField` renders. A grant already saved shows its role
 * and cannot change it (end the grant and add another); a new row chooses
 * among the roles on offer and shows the chosen one's description, so
 * whoever grants it reads what they are handing out.
 */
export const GrantRoleSelect = ({
  enforceTwoFactor,
  path,
  readOnly,
  roles,
}: {
  enforceTwoFactor: boolean
  path: string
  readOnly: boolean
  roles: DescribedRole[]
}) => {
  const { t } = useTranslation<CoreTranslations, CoreTranslationKeys>()
  const { initialValue, setValue, showError, value } = useField<string>({
    path,
  })
  const saved = typeof initialValue === 'string' && initialValue !== ''
  const chosen = roles.find((role) => role.key === value)

  const offered = roles.filter(
    (role) => (role.enabled && !role.fromShellOnly) || role.key === value,
  )
  // A stored role this site no longer declares is shown as it is.
  const options = [
    ...offered.map((role) => ({
      label: t('core:grants.roleAndKey', { key: role.key, label: role.label }),
      value: role.key,
    })),
    ...(value && !chosen
      ? [{ label: t('core:grants.notDeclared', { role: value }), value }]
      : []),
  ]

  return (
    <div className="field-type" style={{ flex: '1 1 0' }}>
      <SelectInput
        isClearable={false}
        label={t('core:grants.role')}
        name={path}
        onChange={(option) => {
          if (option && !Array.isArray(option)) {
            setValue((option as { value: string }).value)
          }
        }}
        options={options}
        path={path}
        readOnly={readOnly || saved}
        required
        showError={showError}
        value={value ?? ''}
      />
      <p
        data-grant-role-description
        style={{
          color: 'var(--color-text-secondary)',
          margin: '0.4em 0 0',
        }}
      >
        {chosen
          ? [
              chosen.description,
              chosen.panel
                ? t('core:grants.opensPanel')
                : t('core:grants.noPanel'),
              chosen.twoFactor
                ? enforceTwoFactor
                  ? t('core:grants.twoFactorEnforced')
                  : t('core:grants.twoFactorNotEnforced')
                : '',
              saved ? t('core:grants.fixedOnceSaved') : '',
            ]
              .filter(Boolean)
              .join(' ')
          : value
            ? t('core:grants.notDeclaredDescription')
            : t('core:grants.chooseRole')}
      </p>
    </div>
  )
}

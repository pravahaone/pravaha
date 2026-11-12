import { useTranslations } from 'next-intl'

/**
 * The asterisk beside a required field's label, with its meaning spelled out
 * for a screen reader.
 */
export function RequiredMark() {
  const t = useTranslations('content.form')

  return (
    <span className="required">
      * <span className="sr-only">{t('required')}</span>
    </span>
  )
}

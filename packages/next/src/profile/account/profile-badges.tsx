'use client'

import { useTranslations } from 'next-intl'

import { Badge } from '@pravahaone/ui/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@pravahaone/ui/components/ui/tooltip'

import { NamedIcon } from '../named-icon'
import { useAccountNudges } from './account-nudges-context'

/**
 * The badges a member has earned, on their own account page and nowhere
 * else (`ProfileBadge` says why). Each is a button so the sentence behind
 * it reaches a keyboard, and carries that sentence for a screen reader too:
 * a tooltip is for the eye and is announced by nothing.
 */
export const ProfileBadges = ({ className }: { className?: string }) => {
  const t = useTranslations()
  const { badges } = useAccountNudges()

  if (badges.length === 0) return null

  return (
    <TooltipProvider>
      <ul
        aria-label={t('profile.badges.heading')}
        className={className ?? 'flex flex-wrap gap-2'}
      >
        {badges.map(({ badge, values }) => (
          <li key={badge.id}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Badge
                    render={<button type="button" />}
                    variant="secondary"
                  />
                }
              >
                <NamedIcon name={badge.icon} />
                {t(badge.label as Parameters<typeof t>[0], values)}
                <span className="sr-only">
                  {t(badge.description as Parameters<typeof t>[0], values)}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {t(badge.description as Parameters<typeof t>[0], values)}
              </TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
    </TooltipProvider>
  )
}

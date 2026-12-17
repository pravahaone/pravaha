import type { ComponentProps, ReactNode } from 'react'

import { getAvatarFallback } from '@pravahaone/payload-profile/lib'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@pravahaone/ui/components/ui/avatar'

/** The fields a member's avatar reads; structural so any user shape fits. */
type MemberAvatarSubject = Parameters<typeof getAvatarFallback>[0] & {
  /** The picture `/users/me` answers for this member, or none. */
  avatar?: null | string
}

/**
 * A member's avatar, for every place one is shown. It draws the picture
 * `/users/me` returns as `avatar`, which the server picks by the profile
 * module's `avatars` option, and the generated avatar when there is none or
 * it fails to load: the member's initials on a color, as an SVG. It has no
 * text alternative, so the caller shows the member's name beside it or
 * labels the control around it. `children` are drawn inside it, for a badge.
 */
export const MemberAvatar = ({
  children,
  className,
  size,
  user,
}: {
  children?: ReactNode
  className?: string
  size?: ComponentProps<typeof Avatar>['size']
  user: MemberAvatarSubject
}) => {
  const { background, foreground, initials } = getAvatarFallback(user)

  return (
    <Avatar className={className} size={size}>
      <AvatarImage
        alt=""
        referrerPolicy="no-referrer"
        src={user.avatar ?? undefined}
      />
      <AvatarFallback>
        <svg aria-hidden className="size-full rounded-full" viewBox="0 0 32 32">
          <rect fill={background} height="32" width="32" />
          <text
            dominantBaseline="central"
            fill={foreground}
            fontSize="13"
            fontWeight="500"
            textAnchor="middle"
            x="16"
            y="16"
          >
            {initials}
          </text>
        </svg>
      </AvatarFallback>
      {children}
    </Avatar>
  )
}

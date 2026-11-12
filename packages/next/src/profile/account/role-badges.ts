import type {
  ProfileBadge,
  ProfileBadgeContext,
} from '@pravahaone/payload-profile/lib'

/** The grant rows the platform keeps on an account, where it keeps them. */
const grantsOf = (user: object): readonly unknown[] =>
  'grants' in user && Array.isArray(user.grants) ? user.grants : []

/**
 * Whether the member holds an unended grant of one of `roles`, read off the
 * rows since the browser has no role declarations; it decides only what is
 * shown.
 */
const holdsGrant = (
  ctx: ProfileBadgeContext,
  roles: readonly string[],
): boolean =>
  grantsOf(ctx.user).some((grant) => {
    const { role, until } = (grant ?? {}) as { role?: unknown; until?: unknown }
    return (
      typeof role === 'string' &&
      roles.includes(role) &&
      !(typeof until === 'string' && Date.parse(until) <= ctx.now.getTime())
    )
  })

/** Returns a badge for holding one of the platform's `roles`. */
const roleBadge = (
  badge: string,
  icon: string,
  roles: readonly string[],
): ProfileBadge => ({
  id: `role-${badge}`,
  icon,
  label: `profile.badges.${badge}.label`,
  description: `profile.badges.${badge}.description`,
  isEarned: (ctx) => holdsGrant(ctx, roles),
})

/** The badges for the platform's staff roles, before profile's own. */
export const ROLE_BADGES: readonly ProfileBadge[] = [
  roleBadge('admin', 'shield-check', ['core:superuser']),
  roleBadge('editor', 'pen-line', ['content:administrator', 'content:editor']),
  roleBadge('author', 'feather', ['content:author']),
]

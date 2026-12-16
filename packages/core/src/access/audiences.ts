import {
  getAccessRegistry,
  getDeclaredAudiences,
  hasCapability,
  type AccessSource,
} from './capabilities'
import {
  requirePermissionAnswer,
  type CapabilityRequest,
} from './capability-helpers'

/** A group a record can be limited to: a capability with an audience label. */
export type Audience = { key: string; label: string }

/** A function that returns the audiences a config declares. */
export type AudienceSource = (config: AccessSource) => readonly Audience[]

/** Whether the request's person is in `audience`, one of the audiences. */
export type AudiencePermission = (args: {
  audience: string
  req: CapabilityRequest
}) => boolean

/**
 * The audiences the config declares, and the check that a person is in one:
 * they hold its capability, by the roles `pravaha()` keeps.
 */
export const audiencesByRoles: {
  audiences: AudienceSource
  inAudience: AudiencePermission
} = {
  audiences: (config) => getDeclaredAudiences(getAccessRegistry(config)),
  inAudience: ({ audience, req }) =>
    hasCapability(getAccessRegistry(req.payload.config), req.user, audience),
}

/**
 * The prefix of an audience's access value, apart from other modules' values,
 * which share one set (a search-index entry carries its source's).
 */
const AUDIENCE_ACCESS_PREFIX = 'audience:'

/** Returns the access value of the audience of capability `key`. */
export const getAudienceAccessValue = (key: string): string =>
  `${AUDIENCE_ACCESS_PREFIX}${key}`

/** Returns a record's access values: `public`, `member` and each audience's. */
export const getAccessValues = (audiences: readonly Audience[]): string[] => [
  'public',
  'member',
  ...audiences.map(({ key }) => getAudienceAccessValue(key)),
]

/**
 * Returns the access values the request's person passes besides `public`:
 * `member` when signed in, and each audience `inAudience` puts them in.
 */
export const getPassedAccessValues = (
  req: CapabilityRequest,
  audiences: readonly Audience[],
  inAudience: AudiencePermission,
): string[] =>
  req.user
    ? [
        'member',
        ...audiences
          .filter(({ key }) =>
            requirePermissionAnswer(
              inAudience({ audience: key, req }),
              `\`inAudience\` (${key})`,
            ),
          )
          .map(({ key }) => getAudienceAccessValue(key)),
      ]
    : []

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

// Walls by audience: a walled record names its readers with one
// value. Every walling module's values share one namespace (a search-index
// row carries its source's), so an audience's carries the `audience:` prefix.

/** A group a record can be walled to, a capability declared with an audience label, as a plugin is told of it. */
export type Audience = { key: string; label: string }

/** Where a plugin reads the audiences, of the config it is asked on. */
export type AudienceSource = (config: AccessSource) => readonly Audience[]

/** Whether the request's person is in `audience`, one of the audiences. */
export type AudiencePermission = (args: {
  audience: string
  req: CapabilityRequest
}) => boolean

/**
 * A site's audiences answered by the roles `pravaha()` keeps: those its config declares, and whoever holds the
 * capability each is.
 */
export const audiencesByRoles: {
  audiences: AudienceSource
  inAudience: AudiencePermission
} = {
  audiences: (config) => getDeclaredAudiences(getAccessRegistry(config)),
  inAudience: ({ audience, req }) =>
    hasCapability(getAccessRegistry(req.payload.config), req.user, audience),
}

const AUDIENCE_ACCESS_PREFIX = 'audience:'

/** The wall value that stands for the audience of capability `key`. */
export const getAudienceAccessValue = (key: string): string =>
  `${AUDIENCE_ACCESS_PREFIX}${key}`

/** The wall values to choose between: `public` (anyone), `member` (signed in) and each audience's. */
export const getAccessValues = (audiences: readonly Audience[]): string[] => [
  'public',
  'member',
  ...audiences.map(({ key }) => getAudienceAccessValue(key)),
]

/** What the request's person passes besides everyone's `public`: `member` if signed in, and each audience `inAudience` puts them in. */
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

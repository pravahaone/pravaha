import type { AccessArgs, Where } from 'payload'

import { buildPublishedWhere } from '@pravahaone/shared/payload'

import { attachAccessDeclaration } from './declare'

/**
 * A collection read rule that shows anyone what is published, with the query
 * `buildPublishedWhere` builds.
 */
export const published = attachAccessDeclaration(
  ({ req, slug }: Pick<AccessArgs, 'req' | 'slug'>): Where =>
    buildPublishedWhere(req.payload, slug, req.locale),
  { kind: 'public', only: 'published' },
)

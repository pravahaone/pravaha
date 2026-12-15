import type { AccessArgs, Where } from 'payload'

import { buildPublishedWhere } from '@pravahaone/shared/payload'

import { attachAccessDeclaration } from './declare'

/** `buildPublishedWhere`, from inside a collection's read rule. */
export const published = attachAccessDeclaration(
  ({ req, slug }: Pick<AccessArgs, 'req' | 'slug'>): Where =>
    buildPublishedWhere(req.payload, slug, req.locale),
  { kind: 'public', only: 'published' },
)

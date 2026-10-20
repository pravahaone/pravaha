import type { AccessArgs, Where } from 'payload'

import { publishedWhere } from '@pravahaone/shared/payload'

import { declared } from './declare'

/** `publishedWhere`, from inside a collection's read rule. */
export const published = declared(
  ({ req, slug }: Pick<AccessArgs, 'req' | 'slug'>): Where =>
    publishedWhere(req.payload, slug, req.locale),
  { kind: 'public', only: 'published' },
)

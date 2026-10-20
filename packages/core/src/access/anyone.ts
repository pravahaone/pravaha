import type { Access } from 'payload'

import { publicAccess } from './declare'

export const anyone: Access = publicAccess(() => true)

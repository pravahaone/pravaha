import type { Access } from 'payload'

import { attachPublicDeclaration } from './declare'

export const anyone: Access = attachPublicDeclaration(() => true)

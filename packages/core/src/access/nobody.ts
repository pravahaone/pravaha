import { attachAccessDeclaration } from './declare'
import type { BooleanAccess } from './types'

/**
 * A collection or global access rule that refuses everyone, whatever roles
 * they hold.
 */
export const nobody: BooleanAccess = attachAccessDeclaration(() => false, {
  kind: 'nobody',
})

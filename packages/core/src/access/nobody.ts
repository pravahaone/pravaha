import { attachAccessDeclaration } from './declare'
import type { BooleanAccess } from './types'

/** Collection or global level: nobody, whatever they hold: the operation is closed. */
export const nobody: BooleanAccess = attachAccessDeclaration(() => false, {
  kind: 'nobody',
})

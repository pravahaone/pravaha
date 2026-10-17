import { runLogicalPropertiesCheck } from '@pravahaone/theme/check/rtl'

runLogicalPropertiesCheck({
  root: 'src',
  // Generated shadcn primitives: regenerated with `rtl: true`, so physical
  // utilities are fixed by regeneration. Directional icons are still checked.
  exclude: [/^src\/components\/ui\//],
})

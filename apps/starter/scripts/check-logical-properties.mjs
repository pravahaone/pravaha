import { existsSync, readdirSync } from 'node:fs'

import { runLogicalPropertiesCheck } from '@pravahaone/theme/check/rtl'

/*
  The app's own source, and every module package's: the modules render most
  of the site, and they have no check of their own. `@pravahaone/ui` runs its
  own (`packages/ui/scripts`), with its generated primitives excluded.
*/
const modules = ['../../packages', '../../plugins/packages']
  .flatMap((dir) => readdirSync(dir).map((name) => `${dir}/${name}`))
  .filter((dir) => !dir.endsWith('/ui'))
  .map((dir) => `${dir}/src`)
  .filter((dir) => existsSync(dir))

runLogicalPropertiesCheck({
  root: ['src', ...modules],
  exclude: [
    // Email markup: mail clients honor physical properties and `dir`, and
    // many ignore logical ones.
    /\/src\/email\//,
    // Copied from better-auth-ui's registry and locked by hash; fixed
    // upstream, never here.
    /\/better-auth-ui\//,
    // react-pdf documents. Their stylesheet has `textAlign: left | right`
    // only and a PDF page has no writing direction, so logical values do not
    // exist there; an RTL letter chooses left/right per locale inside.
    /^\.\.\/\.\.\/packages\/next\/src\/donation\/pdf\//,
  ],
})

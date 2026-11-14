import { runFontLiteralsCheck } from '@pravahaone/theme/check/fonts'

runFontLiteralsCheck({
  files: ['src/app/(frontend)/fonts.ts'],
  loaders: ['Fraunces', 'Geist', 'Geist_Mono', 'Inter'],
})

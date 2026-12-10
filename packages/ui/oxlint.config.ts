import { next } from '@pravahaone/oxlint-config/next'

const config = next()

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // shadcn's carousel reads Embla's position into state from an effect,
      // and writes `api: api`. The file is generated and never edited, so the
      // two rules are off for it alone and the React Compiler skips this one
      // component; every other finding of the rules is still an error.
      files: ['src/components/ui/carousel.tsx'],
      rules: {
        'object-shorthand': 'off',
        'react/set-state-in-effect': 'off',
      },
    },
  ],
}

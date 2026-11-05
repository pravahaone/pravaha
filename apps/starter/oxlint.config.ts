import { next } from '@pravahaone/oxlint-config/next'

const config = next()

// The template's code is kept as create-payload-app wrote it until the app
// is rebuilt on the platform, so the rules it does not meet are off here.
export default {
  ...config,
  options: { ...config.options, reportUnusedDisableDirectives: 'off' },
  overrides: [
    ...(config.overrides ?? []),
    {
      files: ['**/*'],
      rules: {
        'better-tailwindcss/enforce-canonical-classes': 'off',
        'better-tailwindcss/no-deprecated-classes': 'off',
        'better-tailwindcss/no-unknown-classes': 'off',
        'nextjs/no-before-interactive-script-outside-document': 'off',
        'no-console': 'off',
        'no-unused-vars': 'off',
        'react/immutability': 'off',
        'react/refs': 'off',
        'react/set-state-in-effect': 'off',
        'typescript/await-thenable': 'off',
        'typescript/consistent-type-imports': 'off',
        'typescript/no-deprecated': 'off',
        'typescript/no-floating-promises': 'off',
        'typescript/no-import-type-side-effects': 'off',
        'typescript/prefer-optional-chain': 'off',
        'typescript/prefer-promise-reject-errors': 'off',
        'typescript/restrict-template-expressions': 'off',
        'typescript/use-unknown-in-catch-callback-variable': 'off',
      },
    },
  ],
}

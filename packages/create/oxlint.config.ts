import { pravahaModule } from '@pravahaone/oxlint-config/module'

const config = pravahaModule()

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // A command line's output is its interface.
      files: ['src/**'],
      rules: { 'no-console': 'off' },
    },
  ],
}

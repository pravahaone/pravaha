import { pravahaModule } from '@pravahaone/oxlint-config/module'

// The platform itself, which installs theme and ui with it.
const config = pravahaModule({ onThePlatform: true })

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // The one typed reader of the environment per domain.
      files: ['src/env/**'],
      rules: { 'pravaha/restricted-syntax': 'off' },
    },
  ],
}

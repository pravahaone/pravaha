import { pravahaModule } from '@pravahaone/oxlint-config/module'

const config = pravahaModule()

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // The guards' runners: their report is what they print.
      files: ['src/check/**'],
      rules: { 'no-console': 'off' },
    },
  ],
}

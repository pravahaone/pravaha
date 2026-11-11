import { pravahaNext } from '@pravahaone/oxlint-config/binding'

const config = pravahaNext()

export default {
  ...config,
  // Copied from better-auth-ui's registry and locked by hash: fixed
  // upstream, never here.
  ignorePatterns: [
    ...(config.ignorePatterns ?? []),
    'src/profile/better-auth-ui/',
  ],
}

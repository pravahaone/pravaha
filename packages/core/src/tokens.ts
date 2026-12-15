// Bearer tokens for links that act without a session, from
// `@pravahaone/shared/payload`, where a plugin that takes no core reads them.
export {
  getConfirmationExpiry,
  createToken,
  isSecretEqual,
} from '@pravahaone/shared/payload'

/**
 * Bearer tokens for links that act without a session, from
 * `@pravahaone/shared/payload`, where a module that does not depend on core
 * reads them.
 *
 * @packageDocumentation
 */
export {
  getConfirmationExpiry,
  createToken,
  isSecretEqual,
} from '@pravahaone/shared/payload'

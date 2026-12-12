/**
 * The account's pages and their shell, from the profile module; a tab
 * another module adds is that module's view, in its own group.
 *
 * @packageDocumentation
 */
export { AccountLayout, generateAccountMetadata } from './layout'
export {
  AccountAddEmailPage,
  generateAccountAddEmailMetadata,
  AccountCloseConfirmPage,
  generateAccountCloseConfirmMetadata,
  AccountInvitationPage,
  generateAccountInvitationMetadata,
  AccountMergeConfirmPage,
  generateAccountMergeConfirmMetadata,
  AccountRevertEmailPage,
  generateAccountRevertEmailMetadata,
  AccountWhichAddressPage,
  generateAccountWhichAddressMetadata,
} from './links'
export { AccountPage } from './profile'
export {
  AccountDeleteAccountPage,
  AccountDocumentsPage,
  AccountPreferencesPage,
  AccountSecurityPage,
} from './tabs'

/**
 * The account's pages and their shell, from the profile module; a tab
 * another module adds is that module's view, in its own group.
 *
 * @packageDocumentation
 */
export { AccountLayout, generateAccountMetadata } from './account-layout'
export {
  AccountAddEmailPage,
  generateAccountAddEmailMetadata,
  AccountDeleteAccountConfirmPage,
  generateAccountDeleteAccountConfirmMetadata,
  AccountInvitationPage,
  generateAccountInvitationMetadata,
  AccountMergeConfirmPage,
  generateAccountMergeConfirmMetadata,
  AccountRevertEmailPage,
  generateAccountRevertEmailMetadata,
  AccountWhichAddressPage,
  generateAccountWhichAddressMetadata,
} from './links'
export { AccountPage } from './account-page'
export {
  AccountDeleteAccountPage,
  AccountDocumentsPage,
  AccountPreferencesPage,
  AccountSecurityPage,
} from './tabs'

/**
 * The profile module's client components: the account shell and its
 * sections, the auth forms, and the hooks the app's own sections reuse.
 *
 * @packageDocumentation
 */
export { AccountNav } from './account-nav'
export { AuthUIProvider } from './auth-ui/auth-ui-provider'
export { AuthUIView } from './auth-ui/auth-ui-view'
export { AuthLocaleProvider } from './auth-ui/auth-locale-provider'
export { TermsCheckbox, type LegalLinks } from './auth-ui/terms-checkbox'
export { useAccountUser, AccountGate } from './account/account-gate'
export { AccountNudgeToasts } from './account/account-nudge-toasts'
export { DeviceTimezonePrompt } from './account/device-timezone-prompt'
export {
  HonorificsProvider,
  useHonorificPrefixOptions,
  useHonorificSuffixOptions,
} from './honorifics'
export { AccountNudges } from './account/account-nudges'
export {
  AccountNudgesProvider,
  useAccountNudges,
} from './account/account-nudges-context'
export { AccountSettingsNav } from './account/account-settings-nav'
export { AccountShell } from './account/account-shell'
export { AddEmailClient } from './account/add-email-client'
export { AddEmailDialog } from './account/add-email-dialog'
export {
  createEmptyPostalAddress,
  PostalAddressFields,
  resolvePostalAddressSubdivision,
  normalizePostalAddress,
  formatOneLinePostalAddress,
  getPostalAddressProblems,
  omitEditedProblems,
  type PostalAddressProblems,
  type PostalAddressValue,
} from './account/postal-address-fields'
export { AddressCheckProvider } from './account/address-check'
export { AddressDialog } from './account/address-dialog'
export { AddressSection } from './account/address-section'
export { AppearanceSection } from './account/appearance-section'
export { BirthdateSection } from './account/birthdate-section'
export {
  CalendarLocalesProvider,
  type CalendarLocales,
} from './lib/calendar-locales'
export { BothNamesDialog } from './account/both-names-dialog'
export { ConfirmAccountDeletionClient } from './account/confirm-account-deletion-client'
export { ConfirmMergeClient } from './account/confirm-merge-client'
export { DeleteAccountClient } from './account/delete-account-client'
export {
  DataExportLink,
  DataExportSection,
} from './account/data-export-section'
export { DeleteAccountSection } from './account/delete-account-section'
export { EmailManagementSection } from './account/email-management-section'
export { MergeAccountsSection } from './account/merge-accounts-section'
export { PhoneDialog } from './account/phone-dialog'
export { PhoneSection } from './account/phone-section'
export { ColorSchemeSync } from './preferences/color-scheme-sync'
export { LocaleSync } from './preferences/locale-sync'
export { PreferencesMenu } from './preferences/preferences-menu'
export { ProfileBadges } from './account/profile-badges'
export { ProfileClient } from './account/profile-client'
export { RegionalSection } from './account/regional-section'
export { RelatedPeopleSection } from './account/related-people-section'
export { RelationshipInvitationClient } from './account/relationship-invitation-client'
export { RevertEmailClient } from './account/revert-email-client'
export { SecurityClient } from './account/security-client'
export { TwoFactorChannelSection } from './account/two-factor-channel-section'
export { UserDocumentsSection } from './account/user-documents-section'
export { WhichAddressClient } from './account/which-address-client'
export { VerifyPhoneDialog } from './account/verify-phone-dialog'
export { AuthErrorClient } from './auth/auth-error-client'
export { LinkErrorToast } from './auth/link-error-toast'
export { RouteAuthGate } from './auth/route-auth-gate'
export { useAuthErrorMessage } from './hooks/use-auth-error-message'
export { IdenticonAvatarFallback } from './lib/identicon'
export { NamedIcon } from './named-icon'

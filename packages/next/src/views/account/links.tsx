import {
  AddEmailClient,
  ConfirmAccountDeletionClient,
  ConfirmMergeClient,
  RevertEmailClient,
} from '@pravahaone/next/profile'
import { profileOptions } from '@pravahaone/payload-profile/options'

import { tokenView } from '../shared/token-view'

const addEmail = tokenView('profile.pages', 'addEmail', (locale, param) => (
  <AddEmailClient locale={locale} token={param('token')} />
))

const revertEmail = tokenView(
  'profile.pages',
  'revertEmail',
  (locale, param) => (
    <RevertEmailClient locale={locale} token={param('token')} />
  ),
)

const closeAccount = tokenView(
  'profile.pages',
  'closeAccount',
  (locale, param, _site, config) => (
    <ConfirmAccountDeletionClient
      eraseAfterWindow={profileOptions(config).recovery.eraseAfterWindow}
      locale={locale}
      token={param('token')}
    />
  ),
)

const confirmMerge = tokenView(
  'profile.pages',
  'confirmMerge',
  (locale, param) => (
    <ConfirmMergeClient
      locale={locale}
      requestId={param('requestId')}
      token={param('token')}
    />
  ),
)

/** The page a mailed link to add an email address opens. */
export const AccountAddEmailPage = addEmail.View
/** Returns the add-email page's title, never indexed. */
export const generateAccountAddEmailMetadata = addEmail.generateMetadata
/** The page a mailed link to undo a change of email address opens. */
export const AccountRevertEmailPage = revertEmail.View
/** Returns the revert-email page's title, never indexed. */
export const generateAccountRevertEmailMetadata = revertEmail.generateMetadata
/** The page a mailed link to close the account opens. */
export const AccountCloseConfirmPage = closeAccount.View
/** Returns the close-account confirmation page's title, never indexed. */
export const generateAccountCloseConfirmMetadata = closeAccount.generateMetadata
/** The page a mailed link to merge two accounts opens. */
export const AccountMergeConfirmPage = confirmMerge.View
/** Returns the merge confirmation page's title, never indexed. */
export const generateAccountMergeConfirmMetadata = confirmMerge.generateMetadata

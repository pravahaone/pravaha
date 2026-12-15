import {
  AddEmailClient,
  ConfirmAccountDeletionClient,
  ConfirmMergeClient,
  RelationshipInvitationClient,
  RevertEmailClient,
  WhichAddressClient,
} from '@pravahaone/next/profile'
import { getProfileOptions } from '@pravahaone/payload-profile/options'

import { createTokenView } from '../shared/create-token-view'

const addEmail = createTokenView(
  'profile.pages',
  'addEmail',
  (locale, param) => <AddEmailClient locale={locale} token={param('token')} />,
)

const revertEmail = createTokenView(
  'profile.pages',
  'revertEmail',
  (locale, param) => (
    <RevertEmailClient locale={locale} token={param('token')} />
  ),
)

const closeAccount = createTokenView(
  'profile.pages',
  'closeAccount',
  (locale, param, _site, config) => (
    <ConfirmAccountDeletionClient
      eraseAfterWindow={getProfileOptions(config).recovery.eraseAfterWindow}
      locale={locale}
      token={param('token')}
    />
  ),
)

const confirmMerge = createTokenView(
  'profile.pages',
  'confirmMerge',
  (locale, param) => (
    <ConfirmMergeClient
      by={param('by')}
      locale={locale}
      requestId={param('requestId')}
      side={param('side')}
      token={param('token')}
    />
  ),
)

const invitation = createTokenView(
  'profile.pages',
  'invitation',
  (locale, param) => (
    <RelationshipInvitationClient locale={locale} token={param('token')} />
  ),
)

const whichAddress = createTokenView(
  'profile.pages',
  'whichAddress',
  (locale) => <WhichAddressClient locale={locale} />,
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
export const AccountDeleteAccountConfirmPage = closeAccount.View
/** Returns the close-account confirmation page's title, never indexed. */
export const generateAccountDeleteAccountConfirmMetadata =
  closeAccount.generateMetadata
/** The page a mailed link to merge two accounts opens. */
export const AccountMergeConfirmPage = confirmMerge.View
/** Returns the merge confirmation page's title, never indexed. */
export const generateAccountMergeConfirmMetadata = confirmMerge.generateMetadata
/** The page an invitation to record a relationship opens. */
export const AccountInvitationPage = invitation.View
/** Returns the invitation page's title, never indexed. */
export const generateAccountInvitationMetadata = invitation.generateMetadata
/** "Which address did I use?", offered from the sign-in screen. */
export const AccountWhichAddressPage = whichAddress.View
/** Returns the "Which address did I use?" page's title, never indexed. */
export const generateAccountWhichAddressMetadata = whichAddress.generateMetadata

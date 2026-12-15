import {
  getAppleWalletSettings,
  getGoogleWalletSettings,
} from '@pravahaone/core/env'

/** The reservation module's `wallet.apple`, as this site's `.env` sets it. */
export const appleWallet = getAppleWalletSettings()

/** The reservation module's `wallet.google`, as this site's `.env` sets it. */
export const googleWallet = getGoogleWalletSettings()

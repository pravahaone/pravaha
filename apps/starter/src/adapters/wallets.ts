import { appleWalletSettings, googleWalletSettings } from '@pravahaone/core/env'

/** The reservation module's `wallet.apple`, as this site's `.env` sets it. */
export const appleWallet = appleWalletSettings()

/** The reservation module's `wallet.google`, as this site's `.env` sets it. */
export const googleWallet = googleWalletSettings()

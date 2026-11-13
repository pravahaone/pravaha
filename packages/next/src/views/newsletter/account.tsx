import { NotificationsClient } from '@pravahaone/next/subscription'

import type { ViewArgs } from '../shared/args'
import { localeIn } from '../shared/site'

/** The account's tab of what the member is sent, and by which channel. */
export async function AccountNotificationsPage({ config, params }: ViewArgs) {
  return (
    <NotificationsClient
      locale={await localeIn(config, (await params).locale)}
    />
  )
}

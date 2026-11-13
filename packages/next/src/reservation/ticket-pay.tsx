'use client'

import { useState } from 'react'

import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'

import { PayNowButton } from './pay-now-button'

/**
 * A visitor's way to pay their registration from its ticket, opened by the
 * link their mail carries: the link's key stands in for the account they
 * do not have.
 */
export function TicketPay({
  id,
  linkKey,
  locale,
}: {
  id: number | string
  linkKey: string
  locale: string
}) {
  const [unopened, setUnopened] = useState<null | string>(null)
  return (
    <div className="flex flex-col items-center gap-2 print:hidden">
      <PayNowButton
        collection="registrations"
        id={id}
        linkKey={linkKey}
        locale={locale}
        onError={setUnopened}
      />
      <FormStatus error={unopened} />
    </div>
  )
}

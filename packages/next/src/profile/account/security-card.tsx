import type { ReactNode } from 'react'

import { Card, CardContent } from '@pravahaone/ui/components/ui/card'

/**
 * A Security-tab card of the profile module's own, laid out as
 * better-auth-ui's cards beside it are: the heading above the card, the
 * card's one action at the heading's end, and the content inside. The
 * other tabs keep `SettingsCard`.
 *
 * The heading is an `<h2>`, as the library's are, so each card is a
 * heading for screen-reader navigation; `id` is the anchor links use.
 */
export const SecurityCard = ({
  action,
  children,
  id,
  title,
}: {
  action?: ReactNode
  children: ReactNode
  id: string
  title: string
}) => (
  <section className="flex flex-col gap-3" id={id}>
    <div className="flex items-end justify-between gap-3">
      <h2 className="truncate text-sm font-semibold">{title}</h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
    <Card>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  </section>
)

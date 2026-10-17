import { CircleAlert, CircleCheck } from 'lucide-react'

import { alertTone } from '@pravahaone/ui/components/alert-tone'
import { Alert, AlertDescription } from '@pravahaone/ui/components/ui/alert'

/**
 * The outcome of an async form submission, announced to assistive
 * technology and shown inline. Render it once per form, unconditionally,
 * and pass whichever message applies.
 *
 * Its two `sr-only` live regions are always rendered, because a screen
 * reader announces only changes to a region it already watches: an error
 * goes to `role="alert"`, a notice to `role="status"`. The visible `Alert`
 * repeats the text with `aria-hidden`, so the message is announced once.
 */
export const FormStatus = ({
  error,
  notice,
}: {
  error?: string | null
  notice?: string | null
}) => (
  <>
    <div className="sr-only" aria-live="assertive" role="alert">
      {error ?? ''}
    </div>
    <div className="sr-only" aria-live="polite" role="status">
      {notice ?? ''}
    </div>

    {/* Server messages and user-supplied values are not length-bounded. */}
    {error ? (
      <Alert aria-hidden="true" variant="destructive">
        <CircleAlert aria-hidden className="size-4" />
        <AlertDescription className="wrap-break-word">{error}</AlertDescription>
      </Alert>
    ) : null}
    {notice ? (
      <Alert aria-hidden="true" className={alertTone.success}>
        <CircleCheck aria-hidden className="size-4" />
        <AlertDescription className="wrap-break-word">
          {notice}
        </AlertDescription>
      </Alert>
    ) : null}
  </>
)

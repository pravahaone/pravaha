import type { ComponentProps } from 'react'
import { XIcon } from 'lucide-react'

import { Button } from '@pravahaone/ui/components/ui/button'
import { DialogClose, DialogContent } from '@pravahaone/ui/components/ui/dialog'

/**
 * `DialogContent` with a close control whose name the caller supplies.
 *
 * The name arrives as `closeLabel`, already in the visitor's language: the
 * generated primitive's own control says "Close" in English and its file is
 * never edited, so this turns that control off and draws the same one in
 * its place. Use it in place of `DialogContent`: `check-ui-strings` reports
 * one used without `showCloseButton={false}`.
 */
export const DialogBody = ({
  children,
  closeLabel,
  ...props
}: Omit<ComponentProps<typeof DialogContent>, 'showCloseButton'> & {
  /** The close control's accessible name. */
  closeLabel: string
}) => (
  <DialogContent showCloseButton={false} {...props}>
    {children}
    <DialogClose
      render={
        <Button
          className="absolute inset-e-2 top-2"
          size="icon-sm"
          variant="ghost"
        />
      }
    >
      <XIcon aria-hidden />
      <span className="sr-only">{closeLabel}</span>
    </DialogClose>
  </DialogContent>
)

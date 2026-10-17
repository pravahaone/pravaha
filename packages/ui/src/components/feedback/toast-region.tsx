'use client'

import { useColorScheme } from '@pravahaone/theme/react'
import { Toaster } from '@pravahaone/ui/components/ui/sonner'

export { toast } from 'sonner'

/**
 * The site's one toast region: the generated sonner `Toaster`, named and
 * drawn for this site. Mount it once, in the app shell; `toast()` from
 * this module (sonner's own) reaches it from anywhere, better-auth-ui's
 * screens included.
 *
 * Both names come from the caller, already in the visitor's language: the
 * region's (`label`, which sonner otherwise calls "Notifications") and the
 * close control's (`dismissLabel`, what pressing it does; sonner's is
 * "Close toast", in English). The color scheme is the site's own choice,
 * not the operating system's, and the type is the site's body face.
 * `check-ui-strings` reports a `Toaster` rendered anywhere else, or asked
 * for a close control without its name.
 */
export const ToastRegion = ({
  dismissLabel,
  label,
}: {
  /** The close control's accessible name: what pressing it does. */
  dismissLabel: string
  /** The region's accessible name. */
  label: string
}) => {
  const { resolved } = useColorScheme()

  return (
    <Toaster
      closeButton
      containerAriaLabel={label}
      theme={resolved}
      toastOptions={{
        // sonner sets a system font on its region; the site's body face.
        classNames: { toast: 'cn-toast font-sans' },
        closeButtonAriaLabel: dismissLabel,
      }}
    />
  )
}

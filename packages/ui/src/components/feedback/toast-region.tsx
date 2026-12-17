'use client'

import { useTheme } from 'next-themes'

import { Toaster } from '@pravahaone/ui/components/ui/sonner'

export { toast } from 'sonner'

/**
 * The site's one toast region: the generated sonner `Toaster`, named and
 * drawn for this site. Mount it once, in the app shell; `toast()`, sonner's,
 * exported here, reaches it from anywhere, better-auth-ui's screens
 * included. Both accessible names come from the caller in the visitor's
 * language (sonner's own are English); the color scheme is the visitor's,
 * read from `next-themes`, or the site's where it forces one, and the type is
 * the site's body face.
 * `check-ui-strings` reports a `Toaster` rendered anywhere else.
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
  // The generated `Toaster` reads `theme`, the stored choice, which
  // `forcedTheme` does not replace.
  const { forcedTheme } = useTheme()
  return (
    <Toaster
      {...(forcedTheme === 'dark' || forcedTheme === 'light'
        ? { theme: forcedTheme }
        : {})}
      closeButton
      containerAriaLabel={label}
      toastOptions={{
        // sonner sets a system font on its region; the site's body face.
        classNames: { toast: 'cn-toast font-sans' },
        closeButtonAriaLabel: dismissLabel,
      }}
    />
  )
}

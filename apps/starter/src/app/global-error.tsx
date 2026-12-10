'use client'

import type { ErrorInfo } from 'next/error'
import Link from 'next/link'

/**
 * The boundary for an error in a root layout, which `[locale]/error.tsx`
 * cannot catch. It replaces the layout, so it renders its own document
 * without the site's styles, and without the messages provider the layout
 * mounts: its words are English, the content module's `pages` messages.
 */
export default function GlobalError({ retry }: ErrorInfo) {
  return (
    <html lang="en">
      <body>
        {/* ui-string: no messages provider above a root layout's boundary */}
        <h1>This page could not load.</h1>
        <button onClick={retry} type="button">
          {/* ui-string: no messages provider above a root layout's boundary */}
          Try again
        </button>{' '}
        {/* ui-string: no messages provider above a root layout's boundary */}
        <Link href="/">Go home</Link>
      </body>
    </html>
  )
}

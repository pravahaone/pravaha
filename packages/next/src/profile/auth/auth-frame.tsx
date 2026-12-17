import type { ReactNode } from 'react'
import Link from 'next/link'

/**
 * The page frame of the sign-in pages: a muted page with one narrow, centered
 * column that holds the site's mark as the link to the home page, the page,
 * and the site's controls under it. The layout and its classes are those of
 * shadcn's `login-03` block. It draws nothing fixed to the screen, so the
 * whole page scrolls when a form is taller than the screen.
 */
export const AuthFrame = ({
  children,
  locale,
  logo,
  utilities,
}: {
  children: ReactNode
  locale: string
  /** The site's mark and name, wrapped in a link to the locale's home page. */
  logo: ReactNode
  /** The site's controls under the page, such as the language control. */
  utilities?: ReactNode
}) => (
  <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
    <div className="flex w-full max-w-sm flex-col gap-6">
      <Link
        className="flex items-center gap-2 self-center font-medium"
        href={`/${locale}`}
      >
        {logo}
      </Link>
      {children}
      {utilities ? <div className="self-center">{utilities}</div> : null}
    </div>
  </div>
)

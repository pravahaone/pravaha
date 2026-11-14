import { Fraunces, Inter } from 'next/font/google'
import { GeistMono } from 'geist/font/mono'

// `next/font` reads these options from the source at build time: each must be
// a literal, as a computed one passes `tsc` and fails `next build`.

// The default `civic`'s one face, and `editorial`'s body face. `swap`, not
// `optional`, so a slow connection still gets the face.
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans-body',
  preload: true,
})

// `editorial`'s display face; the optical-size axis keeps it even across sizes.
const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  axes: ['SOFT', 'WONK', 'opsz'],
  variable: '--font-serif-display-fraunces',
  preload: false,
})

/**
 * Every font variable, for the `<html>` className. All are declared whatever
 * the identity, since an undeclared one sends an identity to its fallback
 * face. Only the default identity's faces are preloaded, since a preloaded
 * family is fetched on every page; a site that changes its identity changes
 * the `preload` literals to match.
 */
export const fontVariables = [
  inter.variable,
  fraunces.variable,
  GeistMono.variable,
]

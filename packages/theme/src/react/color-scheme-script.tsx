import Script from 'next/script'

import { COLOR_SCHEME_ATTRIBUTE, COLOR_SCHEME_STORAGE_KEY } from '../scheme'

/**
 * The no-flash script: applies a stored light/dark choice before first
 * paint. Rendered as the first child of `<body>` with `beforeInteractive`,
 * so Next injects it ahead of hydration and React 19's nesting rules are
 * satisfied (a `<script>` directly under `<html>` is rejected). It is tiny
 * on purpose: a visitor with no stored choice needs no JavaScript at all,
 * since the palette CSS follows `prefers-color-scheme` on its own.
 *
 * A locale change remounts the layout that renders this, and React then
 * creates the element on the client, which the development build reports
 * as a script that will not execute. That is accepted: the attribute set
 * on the initial load survives the navigation, the message is absent from
 * the production build, and the alternatives (a cookie, which makes every
 * page dynamic, or `<html>` above the locale layout, which loses `lang`)
 * cost more than a development log line. Deleting the script would put a
 * flash of the wrong scheme on every cold load for anyone who chose dark.
 */
export const ColorSchemeScript = () => (
  // `beforeInteractive` outside `_document.js` is what this rule expects
  // to catch, but that expectation is Pages-Router-shaped: in the App
  // Router root layout it is Next's documented way to run a script before
  // hydration.
  <Script
    id="color-scheme-no-flash"
    // oxlint-disable-next-line nextjs/no-before-interactive-script-outside-document
    strategy="beforeInteractive"
    dangerouslySetInnerHTML={{
      // The try/catch is not optional: `localStorage` throws where site
      // data is blocked, and an exception here would abort the inline
      // scripts after it.
      __html: `try{var t=localStorage.getItem('${COLOR_SCHEME_STORAGE_KEY}');if(t==='dark'||t==='light')document.documentElement.setAttribute('${COLOR_SCHEME_ATTRIBUTE}',t)}catch(e){}`,
    }}
  />
)

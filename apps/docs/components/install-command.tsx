'use client'

import { useEffect, useState } from 'react'

/**
 * The shadcn command that copies a registry item into a site, with
 * this site's own origin, since the built registry is served from `/r/`
 * wherever the site is hosted.
 */
export const InstallCommand = ({ item }: { item: string }) => {
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  return (
    <pre>
      <code>{`npx shadcn@latest add ${origin || 'https://<this site>'}/r/${item}.json`}</code>
    </pre>
  )
}

'use client'

import { useEffect, useState } from 'react'

/**
 * The shadcn command that copies a registry item into a site, with
 * this site's own origin and base path, since the built registry is served
 * from `/r/` under them wherever the site is hosted.
 */
export const InstallCommand = ({ item }: { item: string }) => {
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  return (
    <pre>
      <code>{`npx shadcn@latest add ${origin || 'https://<this site>'}${process.env.NEXT_PUBLIC_BASE_PATH}/r/${item}.json`}</code>
    </pre>
  )
}

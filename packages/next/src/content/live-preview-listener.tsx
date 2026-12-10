'use client'

import { useRouter } from 'next/navigation'

import { RefreshRouteOnSave as PayloadLivePreview } from '@payloadcms/live-preview-react'

/**
 * A listener that refreshes the route while the admin panel edits the
 * document it shows, so a draft page redraws as an editor types; mounted on
 * a route only in draft mode. The panel posts from this page's own origin;
 * the server's render listens to nothing.
 */
export function LivePreviewListener() {
  const router = useRouter()
  return (
    <PayloadLivePreview
      refresh={() => router.refresh()}
      serverURL={typeof window === 'undefined' ? '' : window.location.origin}
    />
  )
}

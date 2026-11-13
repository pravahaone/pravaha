import { Download } from 'lucide-react'

import type { PublicationFile } from '@pravahaone/payload-publication/types'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * The download link of a publication. The file's URL is Payload's own file
 * route, which checks the publication's access on every request, so a link
 * a reader forwards shows the recipient a sign-in, not the file.
 */
export function DownloadLink({
  file,
  label,
}: {
  file: PublicationFile
  label: string
}) {
  if (!file.url) return null
  return (
    <a
      className={buttonVariants({ variant: 'outline' })}
      download
      href={file.url}
    >
      <Download aria-hidden className="size-4" />
      {label}
    </a>
  )
}

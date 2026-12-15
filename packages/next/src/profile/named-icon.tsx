'use client'

import { DynamicIcon, type IconName } from 'lucide-react/dynamic'

/**
 * A lucide icon by its kebab-case name, as navigation entries carry it.
 * Loads on demand; the placeholder keeps the row's height meanwhile.
 */
export const NamedIcon = ({ name }: { name?: string }) =>
  name ? (
    <DynamicIcon
      aria-hidden
      className="size-4"
      fallback={() => <span aria-hidden className="inline-block size-4" />}
      name={name as IconName}
    />
  ) : null

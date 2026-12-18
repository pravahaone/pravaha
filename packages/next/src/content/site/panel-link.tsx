import type { ComponentProps } from 'react'

import { NavigationMenuLink } from '@pravahaone/ui/components/ui/navigation-menu'

import { CMSLink } from '../link'

/**
 * A link in a header panel: the menu's own link part, drawn as a `CMSLink`,
 * so following it closes the panel, to another page or to the one shown. A
 * site's own panel layouts draw their links with it; a plain link leaves the
 * panel open over the next page. The part pads its link for its hover and
 * focus surface, so a link set among text takes `-m-2` to keep its place.
 */
export function PanelLink({
  className,
  ...link
}: ComponentProps<typeof CMSLink>) {
  return (
    <NavigationMenuLink
      className={className}
      closeOnClick
      render={<CMSLink {...link} />}
    />
  )
}

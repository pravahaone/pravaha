import { CMSLink } from '../../link'
import { Media } from '../../media/media'
import type { ListingViewProps } from '../listing-view-props'

/**
 * Pictures in a grid with the title beneath each; any count. Needs an
 * image: an item without one is left out rather than drawn as a hole.
 */
export function GalleryView({ items }: ListingViewProps) {
  return (
    <ul className="grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 lg:grid-cols-4">
      {items
        .filter((item) => item.image)
        .map((item) => (
          <li
            className="relative flex flex-col gap-2"
            key={`${item.collection}:${item.id}`}
          >
            <Media
              className="aspect-square overflow-hidden rounded-lg"
              fromSizes={item.imageFromSizes}
              imgClassName="size-full object-cover"
              resource={item.image}
              size="25vw"
            />
            {item.href ? (
              <CMSLink
                appearance="inline"
                className="text-sm before:absolute before:inset-0"
                url={item.href}
              >
                {item.title}
              </CMSLink>
            ) : (
              <span className="text-sm">{item.title}</span>
            )}
          </li>
        ))}
    </ul>
  )
}

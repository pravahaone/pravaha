import type { RequiredDataFromCollectionSlug } from 'payload'

import { ADMIN_ROUTE } from '@/routes'
import { DYNAMIC_NOTE, type PostArgs } from './post-1'

export const buildPost2: (
  args: PostArgs,
) => RequiredDataFromCollectionSlug<'posts'> = ({
  heroImage,
  blockImage,
  author,
  byline,
  markdown,
  tags,
}) => ({
  slug: 'global-gaze',
  _status: 'published',
  kind: 'announcement',
  authors: [author],
  byline: [byline],
  content:
    markdown(`## Explore the untold and overlooked. A magnified view into the corners of the world, where every story deserves its spotlight.

<banner style="info">
  **Disclaimer:** This content is fabricated and for demonstration purposes only. To edit this post, [navigate to the admin dashboard.](${ADMIN_ROUTE})
</banner>

## The Power of Resilience: Stories of Recovery and Hope

Throughout history, regions across the globe have faced the devastating impact of natural disasters, the turbulence of political unrest, and the challenging ripples of economic downturns. In these moments of profound crisis, an often-underestimated force emerges: the indomitable resilience of the human spirit. These are not just tales of mere survival, but stories of communities forging bonds, uniting with a collective purpose, and demonstrating an innate ability to overcome.

<mediaBlock media="${blockImage.id}"/>

From neighbors forming makeshift rescue teams during floods to entire cities rallying to rebuild after economic collapse, the essence of humanity is most evident in these acts of solidarity. As we delve into these narratives, we witness the transformative power of community spirit, where adversity becomes a catalyst for growth, unity, and a brighter, rebuilt future.

<banner style="info">
  ${DYNAMIC_NOTE}
</banner>
`),
  heroImage: heroImage.id,
  meta: {
    description:
      'Explore the untold and overlooked. A magnified view into the corners of the world, where every story deserves its spotlight.',
    image: heroImage.id,
    title: 'Global Gaze: Beyond the Headlines',
  },
  relatedPosts: [], // this is populated by the seed script
  title: 'Global Gaze: Beyond the Headlines',
  tags,
})

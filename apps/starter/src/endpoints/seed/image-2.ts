import type { Media } from '@/payload-types'

export const image2: Omit<Media, 'createdAt' | 'id' | 'updatedAt'> = {
  alt: 'A broad dark curve sweeping across the frame, edged in amber light',
}

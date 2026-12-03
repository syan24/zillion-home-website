import type { Media } from '@/payload-types'

import { resolvePublicImage, type PublicImageUse } from '@/lib/media/publicImage'

export type { PublicImageUse }

export function resolveMedia(
  media: number | Media | null | undefined,
  altOverride?: string | null,
  use: PublicImageUse = 'feature',
): { src?: string; alt: string; srcSet?: string; sizes?: string } {
  if (!media || typeof media === 'number') {
    return { alt: altOverride || '' }
  }

  const image = resolvePublicImage(media, use)
  if (!image) {
    return { alt: altOverride || media.alt || '' }
  }

  return {
    src: image.src,
    alt: altOverride || image.alt,
    srcSet: image.srcSet,
    sizes: image.sizes,
  }
}

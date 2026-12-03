import React from 'react'

import type { Media } from '@/payload-types'

import { HomeHero, type MarketingLink } from '@/components/Marketing/sections'
import { resolveMedia } from '@/components/Marketing/media'

type BuilderHeroProps = {
  eyebrow?: string | null
  headline?: string | null
  headlineAccent?: string | null
  description?: string | null
  badgePrimary?: string | null
  badgeSecondary?: string | null
  badgeMuted?: string | null
  links?:
    | {
        link?: {
          label?: string | null
          url?: string | null
          type?: 'custom' | 'reference' | null
          reference?: {
            value: number | { slug?: string | null }
          } | null
        } | null
      }[]
    | null
  media?: number | Media | null
}

export const BuilderHero: React.FC<BuilderHeroProps> = async ({
  eyebrow,
  headline,
  headlineAccent,
  description,
  badgePrimary,
  badgeSecondary,
  badgeMuted,
  links,
  media,
}) => {
  const mappedLinks: MarketingLink[] = (links || [])
    .map((item) => {
      const reference = item.link?.reference
      const referencedSlug =
        item.link?.type === 'reference' && reference && typeof reference.value === 'object'
          ? reference.value.slug
          : undefined
      const href = referencedSlug
        ? referencedSlug === 'home'
          ? '/'
          : `/${referencedSlug}`
        : item.link?.url

      return {
        label: item.link?.label,
        href,
        variant: 'enquiry' as const,
      }
    })
    .filter((link) => link.label && link.href)

  return (
    <HomeHero
      eyebrow={eyebrow}
      headline={headline}
      headlineAccent={headlineAccent}
      description={description}
      image={await resolveMedia(media, null, 'hero')}
      badgePrimary={badgePrimary}
      badgeSecondary={badgeSecondary}
      badgeMuted={badgeMuted}
      links={mappedLinks}
    />
  )
}

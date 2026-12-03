import React from 'react'

import type { Page } from '@/payload-types'

import { HighImpactHero } from '@/heros/HighImpact'
import { LowImpactHero } from '@/heros/LowImpact'
import { MediumImpactHero } from '@/heros/MediumImpact'
import { BuilderHero } from '@/heros/BuilderHero'
import { prepareEditorState, preparePublicMedia } from '@/lib/media/sizePresence'

const heroes: Record<string, React.ComponentType<any>> = {
  builder: BuilderHero,
  highImpact: HighImpactHero,
  lowImpact: LowImpactHero,
  mediumImpact: MediumImpactHero,
}

export const RenderHero: React.FC<Page['hero']> = async (props) => {
  const { type } = props || {}

  if (!type || type === 'none') return null

  const HeroToRender = heroes[type]

  if (!HeroToRender) return null

  const media =
    props.media && typeof props.media === 'object' ? await preparePublicMedia(props.media) : props.media
  const richText =
    props.richText && typeof props.richText === 'object'
      ? await prepareEditorState(props.richText)
      : props.richText

  return <HeroToRender {...props} media={media} richText={richText} />
}

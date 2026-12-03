import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { CallToActionBlock } from '@/blocks/CallToAction/Component'
import { ContentBlock } from '@/blocks/Content/Component'
import { FormBlock } from '@/blocks/Form/Component'
import { MediaBlock } from '@/blocks/MediaBlock/Component'
import {
  CapabilityListBlock,
  CategoryBarBlock,
  CtaBandBlock,
  PageIntroBlock,
  ProcessSectionBlock,
  ProseSectionBlock,
  ServiceCardsBlock,
  ServiceDetailsBlock,
  SplitFeatureBlock,
} from '@/blocks/marketing/components'
import type { PublicMediaSource } from '@/lib/media/publicImage'
import { prepareEditorState, preparePublicMedia } from '@/lib/media/sizePresence'
import { MARKETING_BLOCK_TYPES } from '@/utilities/pageContent'

const blockComponents: Record<string, React.ComponentType<any>> = {
  capabilityList: CapabilityListBlock,
  categoryBar: CategoryBarBlock,
  content: ContentBlock,
  cta: CallToActionBlock,
  ctaBand: CtaBandBlock,
  formBlock: FormBlock,
  mediaBlock: MediaBlock,
  pageIntro: PageIntroBlock,
  processSection: ProcessSectionBlock,
  proseSection: ProseSectionBlock,
  serviceCards: ServiceCardsBlock,
  serviceDetails: ServiceDetailsBlock,
  splitFeature: SplitFeatureBlock,
}

async function prepareBlockMedia<T>(block: T): Promise<T> {
  if (!block || typeof block !== 'object') return block
  const record = block as T & {
    blockType?: string
    media?: unknown
    richText?: unknown
    introContent?: unknown
    content?: unknown
    columns?: unknown[]
  }
  let next: typeof record = record

  if (record.blockType === 'mediaBlock' && record.media && typeof record.media === 'object') {
    next = { ...next, media: await preparePublicMedia(record.media as PublicMediaSource) }
  }
  if (isRichText(record.richText)) {
    next = { ...next, richText: await prepareEditorState(record.richText) }
  }
  if (isRichText(record.introContent)) {
    next = { ...next, introContent: await prepareEditorState(record.introContent) }
  }
  if (isRichText(record.content)) {
    next = { ...next, content: await prepareEditorState(record.content) }
  }
  if (record.blockType === 'content' && Array.isArray(record.columns)) {
    next = {
      ...next,
      columns: await Promise.all(
        record.columns.map(async (column) => {
          if (!column || typeof column !== 'object' || !isRichText((column as { richText?: unknown }).richText)) {
            return column
          }
          const richText = (column as { richText: Parameters<typeof prepareEditorState>[0] }).richText
          return { ...column, richText: await prepareEditorState(richText) }
        }),
      ),
    }
  }
  return next
}

function isRichText(value: unknown): value is { root: { children: unknown[] } } {
  if (!value || typeof value !== 'object') return false
  const root = (value as { root?: { children?: unknown } }).root
  return Boolean(root && Array.isArray(root.children))
}

export const RenderBlocks: React.FC<{
  blocks: Page['layout'][0][]
  pageSlug?: string | null
}> = async (props) => {
  const { blocks, pageSlug } = props

  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    const prepared = await Promise.all(blocks.map((block) => prepareBlockMedia(block)))
    return (
      <Fragment>
        {prepared.map((block, index) => {
          const { blockType } = block
          const Block = blockComponents[blockType]

          if (Block) {
            if (MARKETING_BLOCK_TYPES.has(blockType)) {
              return <Block {...block} pageSlug={pageSlug} key={block.id || index} />
            }

            return (
              <div className="my-16" key={block.id || index}>
                <Block {...block} disableInnerContainer />
              </div>
            )
          }
          return null
        })}
      </Fragment>
    )
  }

  return null
}

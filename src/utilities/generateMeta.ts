import type { Metadata } from 'next'

import type { Media, Page, Config } from '../payload-types'

import { resolvePublicImage } from '@/lib/media/publicImage'
import { preparePublicMedia } from '@/lib/media/sizePresence'

import { mergeOpenGraph } from './mergeOpenGraph'
import { getServerSideURL } from './getURL'

function absoluteUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url
  const serverUrl = getServerSideURL().replace(/\/$/, '')
  return `${serverUrl}${url.startsWith('/') ? url : `/${url}`}`
}

const getImageURL = async (image?: Media | Config['db']['defaultIDType'] | null) => {
  const fallback = absoluteUrl('/website-template-OG.webp')

  if (!image || typeof image !== 'object' || !('url' in image)) return fallback

  const og = resolvePublicImage(await preparePublicMedia(image), 'og')
  return og?.src ? absoluteUrl(og.src) : fallback
}

export const generateMeta = async (args: {
  doc: Partial<Page> | null
}): Promise<Metadata> => {
  const { doc } = args

  const ogImage = await getImageURL(doc?.meta?.image)

  const title = doc?.meta?.title ? doc?.meta?.title + ' | Zillion Home' : 'Zillion Home'

  return {
    description: doc?.meta?.description,
    openGraph: mergeOpenGraph({
      description: doc?.meta?.description || '',
      images: ogImage
        ? [
            {
              url: ogImage,
            },
          ]
        : undefined,
      title,
      url: Array.isArray(doc?.slug) ? doc?.slug.join('/') : '/',
    }),
    title,
  }
}

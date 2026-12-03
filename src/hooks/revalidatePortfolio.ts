import type { CollectionAfterChangeHook } from 'payload'

import { revalidatePublicPath } from '@/lib/cache/revalidatePublic'

export const revalidatePortfolio: CollectionAfterChangeHook = ({ doc, req }) => {
  if (req.context.disableRevalidate) return doc

  try {
    revalidatePublicPath('/projects')
    const slug =
      doc && typeof doc === 'object' && 'slug' in doc && typeof doc.slug === 'string' ? doc.slug : null
    if (slug) revalidatePublicPath(`/projects/${slug}`)
  } catch {
    // Scripts such as the demo seed run outside a Next.js request.
  }

  return doc
}

import type { GlobalAfterChangeHook } from 'payload'
import { revalidateTag } from 'next/cache'

import { revalidatePublicPath } from '@/lib/cache/revalidatePublic'

const paths: Record<string, string> = {
  'projects-page': '/projects',
  'enquiry-page': '/enquiry',
}

export function revalidateGlobal(slug: string): GlobalAfterChangeHook {
  return ({ doc, req: { payload, context } }) => {
    if (!context.disableRevalidate) {
      payload.logger.info(`Revalidating ${slug}`)
      try {
        revalidateTag(`global_${slug}`, 'max')
        const path = paths[slug]
        if (path) revalidatePublicPath(path)
      } catch {
        // Scripts such as the demo seed run outside a Next.js request.
      }
    }
    return doc
  }
}

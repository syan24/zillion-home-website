import type { GlobalAfterChangeHook } from 'payload'

import { revalidateTag } from 'next/cache'

import { revalidatePublicLayouts } from '@/lib/cache/revalidatePublic'

export const revalidateHeader: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) {
    payload.logger.info(`Revalidating header`)

    try {
      revalidateTag('global_header', 'max')
      revalidatePublicLayouts()
    } catch {
      // Scripts such as the demo seed run outside a Next.js request.
    }
  }

  return doc
}

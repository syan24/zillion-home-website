import { revalidatePath } from 'next/cache'

import { publicCachePaths } from '@/i18n/paths'

export { publicCachePaths }

export function revalidatePublicPath(path: string) {
  for (const target of publicCachePaths(path)) {
    revalidatePath(target)
  }
}

/** Header and footer are part of every marketing page. */
export function revalidatePublicLayouts() {
  revalidatePath('/', 'layout')
  revalidatePath('/zh', 'layout')
}

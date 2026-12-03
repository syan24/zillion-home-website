import { revalidatePath, revalidateTag } from 'next/cache'

import { filteredProjectPaths, publicCachePaths, splitLocalePath } from '@/i18n/paths'

export { publicCachePaths }

export function revalidatePublicPath(path: string) {
  for (const target of publicCachePaths(path)) {
    revalidatePath(target)
  }

  const normalized = path.startsWith('/') ? path : `/${path}`
  const { pathname } = splitLocalePath(normalized)
  if (pathname !== '/projects' && !pathname.startsWith('/projects/')) return

  for (const target of filteredProjectPaths()) {
    revalidatePath(target, 'page')
  }
  // Filtered HTML is rebuilt from this cache. Drop it with the pages.
  revalidateTag('portfolio', 'max')
}

/** Header and footer are part of every marketing page. */
export function revalidatePublicLayouts() {
  revalidatePath('/', 'layout')
  revalidatePath('/zh', 'layout')
}

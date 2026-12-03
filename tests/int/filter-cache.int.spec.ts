import { beforeEach, describe, expect, it, vi } from 'vitest'

const revalidatePath = vi.fn()
const revalidateTag = vi.fn()

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
  unstable_cache: (fn: (...args: never[]) => unknown) => fn,
}))

import { revalidatePublicPath } from '@/lib/cache/revalidatePublic'
import { filteredProjectPaths } from '@/i18n/paths'

describe('filtered project pages share the portfolio cache', () => {
  beforeEach(() => {
    revalidatePath.mockClear()
    revalidateTag.mockClear()
  })

  it('revalidates both locales and every cached filter when a project changes', () => {
    revalidatePublicPath('/projects')
    expect(revalidatePath).toHaveBeenCalledWith('/projects')
    expect(revalidatePath).toHaveBeenCalledWith('/zh/projects')
    for (const target of filteredProjectPaths()) {
      expect(revalidatePath).toHaveBeenCalledWith(target, 'page')
    }
    expect(revalidateTag).toHaveBeenCalledWith('portfolio', 'max')
  })

  it('revalidates filtered HTML when a project detail changes', () => {
    revalidatePublicPath('/projects/kew-residence')
    expect(revalidatePath).toHaveBeenCalledWith('/projects/kew-residence')
    expect(revalidatePath).toHaveBeenCalledWith('/zh/projects/kew-residence')
    expect(revalidateTag).toHaveBeenCalledWith('portfolio', 'max')
  })

  it('does not clear the portfolio when another marketing page changes', () => {
    revalidatePublicPath('/about')
    expect(revalidatePath).toHaveBeenCalledWith('/about')
    expect(revalidatePath).toHaveBeenCalledWith('/zh/about')
    expect(revalidateTag).not.toHaveBeenCalled()
  })
})

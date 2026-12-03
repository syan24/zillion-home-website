import { describe, expect, it } from 'vitest'

import {
  isLocaleRedirectExempt,
  localeRedirectPath,
  projectsFilterRewrite,
  publicCachePaths,
  splitLocalePath,
  withLocale,
} from '@/i18n/paths'
import { projectFilterHref } from '@/lib/projects/filters'

describe('public locale paths', () => {
  it('keeps English unprefixed and puts Chinese on /zh', () => {
    expect(splitLocalePath('/projects')).toEqual({ locale: 'en', pathname: '/projects' })
    expect(splitLocalePath('/zh')).toEqual({ locale: 'zh', pathname: '/' })
    expect(splitLocalePath('/zh/projects')).toEqual({ locale: 'zh', pathname: '/projects' })
    expect(withLocale('en', '/zh/about?x=1#top')).toBe('/about?x=1#top')
    expect(withLocale('zh', '/about?x=1#top')).toBe('/zh/about?x=1#top')
    expect(withLocale('zh', '/')).toBe('/zh')
    expect(withLocale('zh', 'https://example.com/about')).toBe('https://example.com/about')
    expect(withLocale('zh', 'mailto:studio@example.com')).toBe('mailto:studio@example.com')
    expect(withLocale('zh', '#interior')).toBe('#interior')
  })

  it('redirects only a Chinese cookie on a cacheable English URL', () => {
    expect(localeRedirectPath('/', 'zh')).toBe('/zh')
    expect(localeRedirectPath('/projects', 'zh')).toBe('/zh/projects')
    expect(localeRedirectPath('/projects', 'en')).toBeNull()
    expect(localeRedirectPath('/zh/projects', 'zh')).toBeNull()
    expect(localeRedirectPath('/zh/projects', 'en')).toBeNull()
    expect(localeRedirectPath('/admin', 'zh')).toBeNull()
    expect(localeRedirectPath('/api/media/file/photo.jpg', 'zh')).toBeNull()
    expect(localeRedirectPath('/swms/token', 'zh')).toBeNull()
    expect(localeRedirectPath('/next/preview', 'zh')).toBeNull()
    expect(localeRedirectPath('/projects/images/1/download', 'zh')).toBeNull()
    expect(localeRedirectPath('/enquiry/upload', 'zh')).toBeNull()
    expect(localeRedirectPath('/favicon.ico', 'zh')).toBeNull()
    expect(isLocaleRedirectExempt('/zh/about')).toBe(true)
  })

  it('sends filtered project listings to the dynamic route and leaves the default listing cached', () => {
    expect(projectsFilterRewrite('/projects', new URLSearchParams())).toBeNull()
    expect(projectsFilterRewrite('/projects', new URLSearchParams('view=project'))).toBeNull()
    expect(projectsFilterRewrite('/projects', new URLSearchParams('view=room'))).toBe('/projects/query')
    expect(projectsFilterRewrite('/projects', new URLSearchParams('space=kitchen'))).toBe(
      '/projects/query',
    )
    expect(projectsFilterRewrite('/zh/projects', new URLSearchParams('type=residential'))).toBe(
      '/zh/projects/query',
    )
    expect(projectsFilterRewrite('/zh/projects/query', new URLSearchParams('space=kitchen'))).toBeNull()
  })

  it('prefixes Chinese filter links and revalidates both HTML entries', () => {
    expect(projectFilterHref({ space: 'kitchen' }, 'gallery', 'zh')).toBe(
      '/zh/projects?space=kitchen#gallery',
    )
    expect(publicCachePaths('/projects')).toEqual(['/projects', '/zh/projects'])
    expect(publicCachePaths('/')).toEqual(['/', '/zh'])
    expect(publicCachePaths('/zh/about')).toEqual(['/about', '/zh/about'])
  })
})

import { defaultLocale, isSiteLocale, type SiteLocale } from '@/i18n/config'

const localePrefix = /^\/zh(?=\/|$)/

/** English stays unprefixed. Chinese lives at `/zh`. */
export function splitLocalePath(pathname: string): { locale: SiteLocale; pathname: string } {
  const path = pathname || '/'
  if (path === '/zh' || localePrefix.test(path)) {
    const rest = path.slice(3)
    return { locale: 'zh', pathname: rest.startsWith('/') ? rest || '/' : `/${rest}` }
  }
  return { locale: defaultLocale, pathname: path.startsWith('/') ? path : `/${path}` }
}

export function withLocale(locale: SiteLocale, href: string): string {
  if (!href) return href
  if (/^(?:[a-z]+:)?\/\//i.test(href) || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return href
  }
  if (href.startsWith('#')) return href

  const hashAt = href.indexOf('#')
  const hash = hashAt >= 0 ? href.slice(hashAt) : ''
  const beforeHash = hashAt >= 0 ? href.slice(0, hashAt) : href
  const queryAt = beforeHash.indexOf('?')
  const search = queryAt >= 0 ? beforeHash.slice(queryAt) : ''
  const path = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash
  const { pathname } = splitLocalePath(path.startsWith('/') ? path : `/${path}`)

  if (locale !== 'zh') return `${pathname}${search}${hash}`
  if (pathname === '/') return `/zh${search}${hash}`
  return `/zh${pathname}${search}${hash}`
}

const exemptPrefixes = ['/admin', '/api', '/swms', '/next', '/_next', '/projects/images']

/** Paths whose response must not be chosen from the locale cookie. */
export function isLocaleRedirectExempt(pathname: string): boolean {
  if (pathname === '/zh' || pathname.startsWith('/zh/')) return true
  if (pathname === '/enquiry/upload') return true
  if (exemptPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true
  }
  if (/\.[a-z0-9]+$/i.test(pathname)) return true
  return false
}

/**
 * Uncached redirect target when a Chinese preference hits an English URL.
 * Null means the request URL is already the cache key for that visitor.
 */
export function localeRedirectPath(pathname: string, cookieValue: string | undefined): string | null {
  if (!isSiteLocale(cookieValue) || cookieValue !== 'zh') return null
  if (isLocaleRedirectExempt(pathname)) return null
  return pathname === '/' ? '/zh' : `/zh${pathname}`
}

const projectFilterKeys = ['type', 'style', 'space', 'project'] as const

const filterSegment = /^[a-z0-9-]{1,80}$/

function filterPart(params: URLSearchParams, key: string): string {
  const value = (params.get(key) || '').trim().toLowerCase()
  return filterSegment.test(value) ? value : '_'
}

/**
 * Cache key for one filtered listing. The browser URL stays on `/projects?...`.
 * The five parts are view, type, style, space, and project. `_` means unset.
 * `null` is the default listing, which stays on `/projects`.
 */
export function projectFilterSelection(params: URLSearchParams): string | null {
  const view = params.get('view') === 'room' ? 'room' : 'project'
  const parts = projectFilterKeys.map((key) => filterPart(params, key))
  if (view !== 'room' && parts.every((part) => part === '_')) return null
  return [view, ...parts].join('~')
}

/** Route params for a selection produced by `projectFilterSelection`. */
export function parseProjectFilterSelection(
  selection: string,
): Record<string, string> | null {
  const parts = selection.split('~')
  if (parts.length !== 5) return null
  const [view, type, style, space, project] = parts
  if (view !== 'project' && view !== 'room') return null
  const params: Record<string, string> = {}
  if (view === 'room') params.view = 'room'
  const assign = (key: string, value: string) => {
    if (value === '_') return true
    if (!filterSegment.test(value)) return false
    params[key] = value
    return true
  }
  if (!assign('type', type)) return null
  if (!assign('style', style)) return null
  if (!assign('space', space)) return null
  if (!assign('project', project)) return null
  if (view === 'project' && !params.type && !params.style && !params.space && !params.project) {
    return null
  }
  return params
}

/**
 * Filtered project listings are rewritten to a path the CDN can cache.
 * Locale is already in the path, so each query string is its own cache entry.
 * The browser URL keeps the query string. `view=project` with no other filter
 * is the default listing and stays on `/projects`.
 */
export function projectsFilterRewrite(pathname: string, params: URLSearchParams): string | null {
  const { pathname: bare } = splitLocalePath(pathname)
  if (bare !== '/projects') return null
  const selection = projectFilterSelection(params)
  if (!selection) return null
  const prefix = pathname === '/zh' || pathname.startsWith('/zh/') ? '/zh' : ''
  return `${prefix}/projects/filters/${selection}`
}

/** ISR paths for every cached filter combination. `revalidatePath` matches the pattern. */
export function filteredProjectPaths(): string[] {
  return ['/projects/filters/[selection]', '/zh/projects/filters/[selection]']
}

/** English and Chinese HTML for one public path. Both are separate CDN entries. */
export function publicCachePaths(path: string): string[] {
  const { pathname } = splitLocalePath(path.startsWith('/') ? path : `/${path}`)
  if (pathname === '/') return ['/', '/zh']
  return [pathname, `/zh${pathname}`]
}

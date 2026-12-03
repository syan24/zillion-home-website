import { cache } from 'react'

import { defaultLocale, isSiteLocale, type SiteLocale } from '@/i18n/config'

/**
 * Locale for the current render. Layouts and pages set it from the URL.
 * Public HTML does not read the locale cookie, so a cached response cannot
 * switch language between visitors.
 */
const requestLocale = cache(() => ({ value: null as SiteLocale | null }))

export function setRequestLocale(locale: SiteLocale) {
  requestLocale().value = locale
}

export function getRequestLocale(): SiteLocale {
  return requestLocale().value ?? defaultLocale
}

export async function getLocale(): Promise<SiteLocale> {
  return getRequestLocale()
}

export function localeFromForm(value: FormDataEntryValue | null): SiteLocale {
  return typeof value === 'string' && isSiteLocale(value) ? value : defaultLocale
}

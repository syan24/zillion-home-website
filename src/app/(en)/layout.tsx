import type { Metadata } from 'next'
import React from 'react'

import { SiteFrame, siteMetadata } from '@/components/SiteFrame'

import './globals.css'

/**
 * Shared ISR lifetime for public English HTML: fresh for 1 hour, then stale
 * while a new copy is generated, up to the Next.js default expire of 1 year.
 * `next start` sends `s-maxage=3600, stale-while-revalidate=31532400`.
 * Vercel stores that revalidate as the prerender expiration and rewrites the
 * browser `Cache-Control` to `public, max-age=0, must-revalidate`.
 * `x-nextjs-stale-time` (default 300) is only the client router cache.
 * Editor saves call `revalidatePath` for both locales.
 */
export const revalidate = 3600

export const metadata: Metadata = siteMetadata

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <SiteFrame locale="en">{children}</SiteFrame>
}

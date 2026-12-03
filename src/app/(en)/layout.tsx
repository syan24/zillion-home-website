import type { Metadata } from 'next'
import React from 'react'

import { SiteFrame, siteMetadata } from '@/components/SiteFrame'

import './globals.css'

/** Shared CDN lifetime for public English HTML. Editor saves call revalidatePath. */
export const revalidate = 3600

export const metadata: Metadata = siteMetadata

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <SiteFrame locale="en">{children}</SiteFrame>
}

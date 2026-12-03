import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { CopyLinkButton } from '@/components/Projects/CopyLinkButton'
import { Lightbox } from '@/components/Projects/Lightbox'
import { PlaceholderImage } from '@/components/PlaceholderImage'
import { Button } from '@/components/ui/button'
import { getLocale } from '@/i18n/getLocale'
import { withLocale } from '@/i18n/paths'
import { getMessages } from '@/i18n/messages'
import { projectFilterHref } from '@/lib/projects/filters'
import { labelForProjectType } from '@/lib/projects/types'
import { loadProjectDetail } from '@/lib/projects/loadPortfolio'
import { getCachedGlobal } from '@/utilities/getGlobals'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

type Args = {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  try {
    const payload = await getPayload({ config: configPromise })
    const projects = await payload.find({
      collection: 'projects',
      depth: 0,
      draft: false,
      limit: 1000,
      overrideAccess: false,
      pagination: false,
      select: { slug: true },
      where: { _status: { equals: 'published' } },
    })
    return projects.docs.flatMap((doc) => (doc.slug ? [{ slug: doc.slug }] : []))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const detail = await loadProjectDetail(decodeURIComponent(slug), await getLocale())
  if (!detail) return { title: 'Projects | Zillion Home' }
  return {
    title: `${detail.project.title} | Zillion Home`,
    description: detail.project.shortDescription || detail.project.description || undefined,
  }
}

export default async function ProjectDetailPage({ params }: Args) {
  const locale = await getLocale()
  const copy = getMessages(locale).projects
  const editorial = await getCachedGlobal('projects-page', 0, locale, false)()
  const { slug } = await params
  const detail = await loadProjectDetail(decodeURIComponent(slug), locale)
  if (!detail) notFound()

  const { project, images, related } = detail
  const typeLabel = labelForProjectType(project.type, editorial?.types)

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border bg-background-warm pb-12 pt-32 lg:pb-16">
        <div className="container">
          <Link href={withLocale(locale, '/projects')} className="text-sm text-muted-foreground hover:text-foreground">
            {copy.back}
          </Link>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-muted-foreground">{typeLabel}</p>
          <h1 className="mt-3 font-serif text-4xl font-light md:text-6xl">{project.title}</h1>
          {project.location && <p className="mt-3 text-foreground-soft">{project.location}</p>}
          {project.shortDescription && <p className="mt-6 max-w-2xl text-lg">{project.shortDescription}</p>}
          <div className="mt-6 flex flex-wrap gap-2">
            {project.styleSlugs.map((slug, index) => (
              <Link key={slug} href={projectFilterHref({ style: slug }, 'gallery', locale)} className="rounded-full border border-border px-3 py-1 text-sm">
                {project.styleNames[index] || slug}
              </Link>
            ))}
            {project.spaceSlugs.map((slug, index) => (
              <Link key={slug} href={projectFilterHref({ space: slug }, 'gallery', locale)} className="rounded-full border border-border px-3 py-1 text-sm">
                {project.spaceNames[index] || slug}
              </Link>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <CopyLinkButton path={withLocale(locale, `/projects/${project.slug}`)} label={copy.copyLink} copiedLabel={copy.copied} />
            {editorial?.enquireLabel && editorial.enquireUrl ? (
              <Button asChild variant="enquiry">
                <Link href={withLocale(locale, editorial.enquireUrl)}>{editorial.enquireLabel}</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container">
          {project.description && (
            <div className="mb-10 max-w-3xl space-y-4 text-foreground-soft">
              {project.description.split(/\n\n+/).map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </div>
          )}
          {images.length ? (
            <Lightbox images={images} copy={copy} />
          ) : (
            <p className="text-foreground-soft">{copy.empty}</p>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-border bg-background-warm py-16">
          <div className="container">
            <h2 className="mb-8 font-serif text-3xl font-light">{copy.related}</h2>
            <div className="grid gap-6 md:grid-cols-3">
              {related.map((item) => (
                <Link key={item.slug} href={withLocale(locale, `/projects/${item.slug}`)} className="block overflow-hidden rounded bg-background">
                  <PlaceholderImage
                    src={item.src || undefined}
                    srcSet={item.srcSet || undefined}
                    sizes={item.sizes || undefined}
                    alt={item.alt}
                    aspectRatio="4/3"
                  />
                  <div className="p-4">
                    <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      {labelForProjectType(item.type, editorial?.types)}
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-light">{item.title}</h3>
                    {item.location && <p className="text-sm text-muted-foreground">{item.location}</p>}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

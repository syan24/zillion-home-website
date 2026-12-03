import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'

import { DesktopProjectFilter, FilterDrawer } from '@/components/Projects/FilterDrawer'
import { Lightbox } from '@/components/Projects/Lightbox'
import { goldPhrase, photoHeroFrame, photoHeroMin } from '@/components/Marketing/sections'
import { PlaceholderImage } from '@/components/PlaceholderImage'
import { Button } from '@/components/ui/button'
import { getLocale } from '@/i18n/getLocale'
import { withLocale } from '@/i18n/paths'
import { getMessages } from '@/i18n/messages'
import { resolveMedia } from '@/components/Marketing/media'
import {
  hasProjectFilters,
  parseProjectFilters,
  projectFilterHref,
  toggleProjectType,
  type ProjectFilters,
} from '@/lib/projects/filters'
import { loadPortfolio } from '@/lib/projects/loadPortfolio'
import { galleryMode } from '@/lib/projects/projectCards'
import { labelForProjectType, visibleProjectTypes } from '@/lib/projects/types'
import { getCachedGlobal } from '@/utilities/getGlobals'

const wrap = 'mx-auto w-full max-w-[1440px] px-[clamp(20px,4vw,56px)]'

function withView(href: string, view: 'project' | 'room') {
  const [path, hash] = href.split('#')
  const next = path.includes('?') ? `${path}&view=${view}` : `${path}?view=${view}`
  return hash ? `${next}#${hash}` : next
}

function countLabel(copy: { imageCount: string; imageCountOne: string }, count: number) {
  const template = count === 1 ? copy.imageCountOne : copy.imageCount
  return template.replace('{count}', String(count))
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const page = await getCachedGlobal('projects-page', 0, locale, false)()
  return {
    title: page?.metaTitle || undefined,
    description: page?.metaDescription || undefined,
  }
}

export default function ProjectsPage() {
  return ProjectsPageScreen({ params: {} })
}

export async function ProjectsPageScreen({
  params,
}: {
  params: Record<string, string | string[] | undefined>
}) {
  const locale = await getLocale()
  const copy = getMessages(locale).projects
  const editorial = await getCachedGlobal('projects-page', 1, locale, false)()
  const typeOptions = visibleProjectTypes(editorial?.types)
  const filters = parseProjectFilters(params)
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view
  const mode = galleryMode(viewParam, filters)
  const portfolio = await loadPortfolio(locale, filters)
  const filtered = hasProjectFilters(filters)
  const cmsHero = await resolveMedia(editorial?.hero, editorial?.heroAlt, 'hero')
  const hero = cmsHero.src
    ? { src: cmsHero.src, alt: cmsHero.alt, projectTitle: '' }
    : null

  const hrefFor = (path: string) => withLocale(locale, path)
  const chipHref = (next: ProjectFilters, view: 'project' | 'room' = mode) =>
    withView(projectFilterHref(next, 'gallery', locale), view)

  return (
    <main className="min-h-screen">
      <section className={`${photoHeroFrame} ${photoHeroMin}`}>
        <div className="absolute inset-0">
          <PlaceholderImage
            src={hero?.src}
            srcSet={cmsHero.srcSet}
            sizes={cmsHero.sizes}
            alt={hero?.alt || copy.heroAlt}
            className="h-full w-full"
            aspectRatio="auto"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(20,18,15,0.6)] via-[rgba(20,18,15,0.2)] to-[rgba(20,18,15,0.85)]" />
        </div>
        <div className={`${wrap} relative flex flex-col gap-8 pb-14 sm:gap-10`}>
          <p className="flex items-center gap-4 text-menu uppercase tracking-[0.4em]">
            <span className="h-px w-12 bg-accent" aria-hidden />
            {editorial?.eyebrow}
          </p>
          <div className="flex flex-wrap items-end justify-between gap-10">
            <h1 className="w-full max-w-[12ch] font-serif text-[clamp(52px,8vw,128px)] font-light leading-[0.94] tracking-[-0.01em]">
              {goldPhrase(editorial?.heading, editorial?.headingAccent)}
            </h1>
            {hero?.projectTitle && (
              <span className="text-menu uppercase tracking-[0.3em] text-[#f5f2ec]/85">
                {copy.pictured.replace('{name}', hero.projectTitle)}
              </span>
            )}
          </div>
        </div>
      </section>

      <section
        id="gallery"
        className={`${wrap} flex scroll-mt-24 flex-col gap-11 py-[clamp(96px,10vw,150px)]`}
      >
        {editorial?.intro ? (
          <p className="max-w-xl text-copy leading-8 text-foreground">{editorial.intro}</p>
        ) : null}
        {/* Plain anchors. Next.js <Link> only changes the query string in the
            client and never runs the filter rewrite, so the listing would stay stale. */}
        <div className="grid grid-cols-2 border border-foreground text-menu uppercase tracking-[0.28em]">
          <a
            href={chipHref({ ...filters, space: undefined }, 'project')}
            aria-current={mode === 'project' ? 'page' : undefined}
            className={
              mode === 'project'
                ? 'flex items-center justify-center bg-background-warm px-4 py-4 text-center text-foreground'
                : 'flex items-center justify-center px-4 py-4 text-center text-muted-foreground'
            }
          >
            {editorial?.byProject}
          </a>
          <a
            href={chipHref({ ...filters, project: undefined, type: undefined }, 'room')}
            aria-current={mode === 'room' ? 'page' : undefined}
            className={
              mode === 'room'
                ? 'flex items-center justify-center border-l border-foreground bg-background-warm px-4 py-4 text-center text-foreground'
                : 'flex items-center justify-center border-l border-foreground px-4 py-4 text-center text-muted-foreground'
            }
          >
            {editorial?.byRoom}
          </a>
        </div>

        {mode === 'project' ? (
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              {editorial?.typeHeading ? (
                <p className="font-serif text-lg italic text-foreground">{editorial.typeHeading}</p>
              ) : null}
              <div className="flex flex-wrap gap-2.5">
                {typeOptions.map((type) => (
                  <StyleChip
                    key={type.value}
                    href={chipHref(toggleProjectType(filters, type.value), 'project')}
                    active={filters.type === type.value}
                  >
                    {type.label}
                  </StyleChip>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {editorial?.filterHeading ? (
                <p className="font-serif text-lg italic text-foreground">{editorial.filterHeading}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <StyleChip
                  href={withView(
                    projectFilterHref({ ...filters, style: undefined }, 'gallery', locale),
                    'project',
                  )}
                  active={!filters.style}
                >
                  {copy.allStyles}
                </StyleChip>
                {portfolio.styles.map((style) => (
                  <StyleChip
                    key={style.slug}
                    href={withView(
                      projectFilterHref({ ...filters, style: style.slug }, 'gallery', locale),
                      'project',
                    )}
                    active={filters.style === style.slug}
                  >
                    {style.name}
                  </StyleChip>
                ))}
                {filtered && (
                  <a
                    href={hrefFor('/projects?view=project#gallery')}
                    className="px-3 text-sm text-muted-foreground hover:text-foreground"
                  >
                    {copy.clear}
                  </a>
                )}
              </div>
            </div>
            {portfolio.cards.length ? (
              <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
                {portfolio.cards.map((project) => (
                  <Link
                    key={project.slug}
                    href={hrefFor(`/projects/${project.slug}`)}
                    className="group flex flex-col gap-5"
                  >
                    <div className="aspect-[4/5] overflow-hidden bg-[#d9d2c5]">
                      <PlaceholderImage
                        src={project.coverSrc || undefined}
                        srcSet={project.coverSrcSet || undefined}
                        sizes={project.coverSizes || undefined}
                        alt={project.coverAlt}
                        aspectRatio="auto"
                        className="h-full w-full motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 border-t border-[#c9c0b0] pt-4">
                      <span className="font-serif text-[28px] font-light leading-tight">{project.title}</span>
                      <span className="text-menu uppercase tracking-[0.24em] text-muted-foreground">
                        {labelForProjectType(project.type, editorial?.types)}
                        {project.location ? ` · ${project.location}` : ''}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-foreground-soft">{copy.emptyProjects}</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-7">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex flex-wrap gap-2.5">
                <StyleChip
                  href={chipHref({ ...filters, space: undefined }, 'room')}
                  active={!filters.space}
                >
                  {copy.allSpaces}
                </StyleChip>
                {portfolio.spaces.map((space) => (
                  <StyleChip
                    key={space.slug}
                    href={chipHref({ ...filters, space: space.slug, project: undefined }, 'room')}
                    active={filters.space === space.slug}
                  >
                    {space.name}
                  </StyleChip>
                ))}
              </div>
              <span className="font-serif text-lg italic text-muted-foreground">
                {countLabel(copy, portfolio.images.length)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <FilterDrawer
                copy={copy}
                filters={filters}
                styles={portfolio.styles}
                spaces={portfolio.spaces}
                projects={portfolio.projects}
                types={typeOptions}
                view="room"
                locale={locale}
              />
              <StyleChip
                href={withView(
                  projectFilterHref({ ...filters, style: undefined }, 'gallery', locale),
                  'room',
                )}
                active={!filters.style}
              >
                {copy.allStyles}
              </StyleChip>
              {portfolio.styles.map((style) => (
                <StyleChip
                  key={style.slug}
                  href={withView(
                    projectFilterHref({ ...filters, style: style.slug }, 'gallery', locale),
                    'room',
                  )}
                  active={filters.style === style.slug}
                >
                  {style.name}
                </StyleChip>
              ))}
              {filtered && (
                <a
                  href={hrefFor('/projects?view=room#gallery')}
                  className="px-3 text-sm text-muted-foreground hover:text-foreground"
                >
                  {copy.clear}
                </a>
              )}
            </div>
            <DesktopProjectFilter
              copy={copy}
              filters={filters}
              styles={portfolio.styles}
              spaces={portfolio.spaces}
              projects={portfolio.projects}
              types={typeOptions}
              view="room"
              locale={locale}
            />
            {portfolio.images.length ? (
              <Lightbox images={portfolio.images} copy={copy} layout="masonry" />
            ) : (
              <p className="text-foreground-soft">{copy.empty}</p>
            )}
          </div>
        )}
      </section>

      <section className="bg-dark text-dark-foreground">
        <div
          className={`${wrap} flex flex-col items-center gap-8 py-[clamp(100px,11vw,170px)] text-center`}
        >
          {editorial?.bandEyebrow ? (
            <p className="text-menu uppercase tracking-[0.4em] text-accent">— {editorial.bandEyebrow}</p>
          ) : null}
          {editorial?.bandHeading ? (
            <h2 className="max-w-[14ch] font-serif text-[clamp(44px,5.6vw,92px)] font-light leading-none">
              <BandHeading text={editorial.bandHeading} accent={editorial.bandAccent || ''} />
            </h2>
          ) : null}
          {editorial?.enquireLabel && editorial.enquireUrl ? (
            <Button
              asChild
              variant="enquiry"
              className="h-auto rounded-none px-10 py-5 text-menu font-normal uppercase tracking-[0.3em] shadow-none"
            >
              <Link href={hrefFor(editorial.enquireUrl)}>{editorial.enquireLabel}</Link>
            </Button>
          ) : null}
        </div>
      </section>
    </main>
  )
}

function BandHeading({ text, accent }: { text: string; accent: string }) {
  if (!accent || !text.includes(accent)) return text
  const [before, after] = text.split(accent)
  return (
    <>
      {before}
      <em className="italic text-accent-gold">{accent}</em>
      {after}
    </>
  )
}

function StyleChip({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      className={
        active
          ? 'border border-primary bg-primary px-5 py-2.5 text-xs tracking-wide text-primary-foreground'
          : 'border border-[#c9c0b0] px-5 py-2.5 text-xs tracking-wide hover:border-foreground'
      }
    >
      {children}
    </a>
  )
}

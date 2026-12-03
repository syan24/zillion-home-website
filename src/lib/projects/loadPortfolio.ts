import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type TypedLocale, type Where } from 'payload'

import type { Media, Project, ProjectImage, Space, Style } from '@/payload-types'
import type { SiteLocale } from '@/i18n/config'
import { resolvePublicImage, type PublicImage, type PublicImageUse } from '@/lib/media/publicImage'
import { preparePublicMedia } from '@/lib/media/sizePresence'

import { hasProjectFilters, imageMatchesTerm, type ProjectFilters } from './filters'
import { selectProjectCards, type ProjectCardSource } from './projectCards'
import type { ProjectType } from './types'
import { publicProjectLocation } from './location'

type Relation<T> = number | T | null | undefined

function asDoc<T>(value: Relation<T>): T | null {
  if (!value || typeof value === 'number') return null
  return value
}

function imageFrom(file: Media | null, use: PublicImageUse, filename?: string | null) {
  if (!file) return null
  const image = resolvePublicImage(file, use)
  if (!image?.src) return null
  return {
    ...image,
    alt: file.alt || '',
    filename: filename || file.filename || 'project-image.jpg',
  }
}

async function preparedMedia(media: Relation<Media>) {
  const file = asDoc(media)
  if (!file) return null
  return preparePublicMedia(file)
}

export type GalleryImage = {
  id: number
  title: string
  caption: string | null
  alt: string
  /** Room grid / masonry. A generated size, not the camera original. */
  src: string
  srcSet?: string
  sizes?: string
  /** Open lightbox. The widest generated size that still fits a large screen. */
  fullSrc: string
  fullSrcSet?: string
  fullSizes?: string
  /** Project cover cards. */
  cardSrc: string
  cardSrcSet?: string
  cardSizes?: string
  filename: string
  downloadHref: string | null
  projectSlug: string
  projectTitle: string
  projectType: ProjectType
  location: string | null
  styleNames: string[]
  spaceNames: string[]
  spaceSlugs: string[]
}

export type PortfolioTerm = { id: number; name: string; slug: string }

export type PortfolioProjectOption = { slug: string; title: string; type: ProjectType }

function names(value: Relation<Style | Space>[] | null | undefined) {
  return (value || [])
    .map((item) => asDoc(item)?.name)
    .filter((name): name is string => Boolean(name))
}

function slugs(value: Relation<Space>[] | null | undefined) {
  return (value || [])
    .map((item) => asDoc(item)?.slug)
    .filter((slug): slug is string => Boolean(slug))
}

function variantFields(image: PublicImage | null) {
  if (!image?.src) return null
  return {
    src: image.src,
    srcSet: image.srcSet,
    sizes: image.sizes,
  }
}

async function toGalleryImage(doc: ProjectImage): Promise<GalleryImage | null> {
  const project = asDoc(doc.project)
  const file = await preparedMedia(doc.image)
  const storedName = asDoc(doc.image)?.filename
  const gallery = imageFrom(file, 'gallery', storedName)
  const full = imageFrom(file, 'lightbox', storedName)
  const card = imageFrom(file, 'card', storedName)
  const display = gallery || card || full
  if (!project?.slug || !display?.src) return null
  if (project._status && project._status !== 'published') return null

  const galleryFields = variantFields(gallery) || variantFields(display)
  const fullFields = variantFields(full) || galleryFields
  const cardFields = variantFields(card) || galleryFields
  if (!galleryFields || !fullFields || !cardFields) return null

  return {
    id: doc.id,
    title: doc.title,
    caption: doc.caption || null,
    alt: display.alt || doc.title,
    src: galleryFields.src,
    srcSet: galleryFields.srcSet,
    sizes: galleryFields.sizes,
    fullSrc: fullFields.src,
    fullSrcSet: fullFields.srcSet,
    fullSizes: fullFields.sizes,
    cardSrc: cardFields.src,
    cardSrcSet: cardFields.srcSet,
    cardSizes: cardFields.sizes,
    filename: display.filename,
    downloadHref: doc.allowDownload ? `/projects/images/${doc.id}/download` : null,
    projectSlug: project.slug,
    projectTitle: project.title,
    projectType: project.type,
    location: publicProjectLocation(project),
    styleNames: names(doc.styles),
    spaceNames: names(doc.spaces),
    spaceSlugs: slugs(doc.spaces),
  }
}

function sortImages(images: GalleryImage[], docs: ProjectImage[]) {
  const order = new Map<number, { project: number; image: number }>()
  for (const doc of docs) {
    const project = asDoc(doc.project)
    order.set(doc.id, {
      project: project?.displayOrder ?? 0,
      image: doc.displayOrder ?? 0,
    })
  }
  return [...images].sort((a, b) => {
    const left = order.get(a.id) || { project: 0, image: 0 }
    const right = order.get(b.id) || { project: 0, image: 0 }
    if (left.project !== right.project) return left.project - right.project
    if (left.image !== right.image) return left.image - right.image
    return a.id - b.id
  })
}

function relationIds(value: Relation<{ id: number }>[] | null | undefined) {
  return (value || [])
    .map((item) => (typeof item === 'number' ? item : item?.id))
    .filter((id): id is number => typeof id === 'number')
}

async function publishedImages(locale: SiteLocale, projectIds: number[]) {
  const payload = await getPayload({ config: configPromise })
  const where: Where = projectIds.length
    ? { and: [{ published: { equals: true } }, { project: { in: projectIds } }] }
    : { id: { equals: -1 } }
  const result = await payload.find({
    collection: 'project-images',
    where,
    depth: 1,
    limit: 200,
    pagination: false,
    overrideAccess: false,
    locale: locale as TypedLocale,
    fallbackLocale: 'en',
  })
  const images = (await Promise.all(result.docs.map((doc) => toGalleryImage(doc)))).filter(
    (image): image is GalleryImage => Boolean(image),
  )
  return { images: sortImages(images, result.docs), docs: result.docs }
}

type SourceImage = GalleryImage & {
  styleIds: number[]
  spaceIds: number[]
  projectId: number
}

type SourceProject = {
  id: number
  slug: string
  title: string
  type: ProjectType
  location: string | null
  styleIds: number[]
  spaceIds: number[]
  featured: { src: string; srcSet?: string; sizes?: string; alt: string } | null
}

type PortfolioSource = {
  styles: PortfolioTerm[]
  spaces: PortfolioTerm[]
  projects: SourceProject[]
  images: SourceImage[]
}

async function featuredCard(media: Relation<Media>) {
  const file = asDoc(media)
  if (!file) return null
  return imageFrom(await preparePublicMedia(file), 'card', file.filename)
}

/**
 * One read of the published portfolio. Filter pages reuse it instead of
 * querying Payload again for every query string. The tag is cleared with the
 * project HTML.
 */
const readCachedPortfolio = unstable_cache(
  async (locale: SiteLocale) => queryPortfolio(locale),
  ['portfolio-source', process.env.VERCEL_DEPLOYMENT_ID?.trim() || 'local'],
  { revalidate: 3600, tags: ['portfolio'] },
)

async function queryPortfolio(locale: SiteLocale): Promise<PortfolioSource> {
  const payload = await getPayload({ config: configPromise })
  const localeOptions = {
    locale: locale as TypedLocale,
    fallbackLocale: 'en' as const,
    overrideAccess: false as const,
  }

  const [styleResult, spaceResult, projectResult] = await Promise.all([
    payload.find({
      collection: 'styles',
      limit: 50,
      sort: 'displayOrder',
      pagination: false,
      ...localeOptions,
    }),
    payload.find({
      collection: 'spaces',
      where: { active: { equals: true } },
      limit: 200,
      sort: 'displayOrder',
      pagination: false,
      ...localeOptions,
    }),
    payload.find({
      collection: 'projects',
      where: { _status: { equals: 'published' } },
      depth: 1,
      limit: 200,
      pagination: false,
      sort: 'displayOrder',
      ...localeOptions,
    }),
  ])

  const styles: PortfolioTerm[] = styleResult.docs
    .map((doc: Style) => ({
      id: doc.id,
      name: doc.name,
      slug: doc.slug || '',
    }))
    .filter((doc) => doc.slug)

  const spaces: PortfolioTerm[] = spaceResult.docs
    .map((doc: Space) => ({
      id: doc.id,
      name: doc.name,
      slug: doc.slug || '',
    }))
    .filter((doc) => doc.slug)

  const publishedProjects = projectResult.docs.filter((doc) => doc.slug)
  const allImages = await publishedImages(
    locale,
    publishedProjects.map((project) => project.id),
  )

  const images: SourceImage[] = allImages.images.flatMap((image) => {
    const doc = allImages.docs.find((item) => item.id === image.id)
    const project = asDoc(doc?.project)
    if (!project?.id) return []
    return [
      {
        ...image,
        styleIds: relationIds(doc?.styles),
        spaceIds: relationIds(doc?.spaces),
        projectId: project.id,
      },
    ]
  })

  const projects: SourceProject[] = await Promise.all(
    publishedProjects.map(async (project) => {
      const featured = await featuredCard(project.featuredImage)
      return {
        id: project.id,
        slug: project.slug as string,
        title: project.title,
        type: project.type,
        location: publicProjectLocation(project),
        styleIds: relationIds(project.styles),
        spaceIds: relationIds(project.spaces),
        featured: featured
          ? {
              src: featured.src,
              srcSet: featured.srcSet,
              sizes: featured.sizes,
              alt: featured.alt,
            }
          : null,
      }
    }),
  )

  return { styles, spaces, projects, images }
}

function shapePortfolio(source: PortfolioSource, filters: ProjectFilters) {
  const { styles, spaces, projects, images } = source
  const styleId = filters.style ? styles.find((item) => item.slug === filters.style)?.id : undefined
  const spaceId = filters.space ? spaces.find((item) => item.slug === filters.space)?.id : undefined
  const knownStyle = !filters.style || Boolean(styleId)
  const knownSpace = !filters.space || Boolean(spaceId)
  const styleIdsByProject = new Map(projects.map((project) => [project.id, project.styleIds]))
  const spaceIdsByProject = new Map(projects.map((project) => [project.id, project.spaceIds]))
  const projectIdBySlug = new Map(projects.map((project) => [project.slug, project.id]))
  const candidateIds = new Set(
    projects
      .filter((project) => {
        if (!knownStyle || !knownSpace) return false
        if (filters.type && project.type !== filters.type) return false
        if (filters.project && project.slug !== filters.project) return false
        return true
      })
      .map((project) => project.id),
  )

  const covers = images
  const filteredImages = images.filter((image) => {
    if (!candidateIds.has(image.projectId)) return false
    const projectId = projectIdBySlug.get(image.projectSlug)
    if (!projectId) return false
    if (styleId && !imageMatchesTerm(image.styleIds, styleIdsByProject.get(projectId), styleId)) {
      return false
    }
    if (spaceId && !imageMatchesTerm(image.spaceIds, spaceIdsByProject.get(projectId), spaceId)) {
      return false
    }
    return true
  })

  const imageStylesBySlug = new Map<string, number[][]>()
  for (const image of covers) {
    const groups = imageStylesBySlug.get(image.projectSlug) || []
    groups.push(image.styleIds)
    imageStylesBySlug.set(image.projectSlug, groups)
  }

  const cardSources: ProjectCardSource[] = projects.map((project) => {
    const fallback = covers.find((image) => image.projectSlug === project.slug)
    const featured = project.featured
    return {
      slug: project.slug,
      title: project.title,
      type: project.type,
      location: project.location,
      styleIds: project.styleIds,
      imageStyles: imageStylesBySlug.get(project.slug) || [],
      coverSrc: featured?.src || fallback?.cardSrc || null,
      coverSrcSet: featured?.srcSet || fallback?.cardSrcSet || null,
      coverSizes: featured?.sizes || fallback?.cardSizes || null,
      coverAlt: featured?.alt || fallback?.alt || project.title,
    }
  })

  return {
    styles,
    spaces,
    images: hasProjectFilters(filters) ? filteredImages : covers,
    covers,
    projects: projectOptions(covers),
    cards: selectProjectCards(cardSources, filters, filters.style ? styleId : undefined),
  }
}

export async function loadPortfolio(locale: SiteLocale, filters: ProjectFilters) {
  const source = await readCachedPortfolio(locale)
  return shapePortfolio(source, filters)
}

function projectOptions(images: GalleryImage[]): PortfolioProjectOption[] {
  const seen = new Map<string, PortfolioProjectOption>()
  for (const image of images) {
    if (!seen.has(image.projectSlug)) {
      seen.set(image.projectSlug, {
        slug: image.projectSlug,
        title: image.projectTitle,
        type: image.projectType,
      })
    }
  }
  return [...seen.values()]
}

export function coverFor(images: GalleryImage[], match: (image: GalleryImage) => boolean) {
  return images.find(match) || null
}

export type ProjectDetail = {
  id: number
  slug: string
  title: string
  type: ProjectType
  location: string | null
  shortDescription: string | null
  description: string | null
  styleNames: string[]
  spaceNames: string[]
  styleSlugs: string[]
  spaceSlugs: string[]
}

export async function loadProjectDetail(slug: string, locale: SiteLocale) {
  const payload = await getPayload({ config: configPromise })
  const localeOptions = {
    locale: locale as TypedLocale,
    fallbackLocale: 'en' as const,
    overrideAccess: false as const,
  }
  const result = await payload.find({
    collection: 'projects',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    depth: 1,
    limit: 1,
    pagination: false,
    ...localeOptions,
  })
  const project = result.docs[0] as Project | undefined
  if (!project?.slug) return null

  const images = (await publishedImages(locale, [project.id])).images

  const relatedResult = await payload.find({
    collection: 'projects',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { type: { equals: project.type } },
        { id: { not_equals: project.id } },
      ],
    },
    depth: 1,
    limit: 6,
    sort: 'displayOrder',
    ...localeOptions,
  })

  const related = await Promise.all(
    (relatedResult.docs as Project[])
      .filter((item) => item.slug)
      .slice(0, 3)
      .map(async (item) => {
        const cover = await featuredCard(item.featuredImage)
        return {
          slug: item.slug as string,
          title: item.title,
          type: item.type,
          location: publicProjectLocation(item),
          src: cover?.src || null,
          srcSet: cover?.srcSet || null,
          sizes: cover?.sizes || null,
          alt: cover?.alt || item.title,
        }
      }),
  )

  const detail: ProjectDetail = {
    id: project.id,
    slug: project.slug,
    title: project.title,
    type: project.type,
    location: publicProjectLocation(project),
    shortDescription: project.shortDescription || null,
    description: project.description || null,
    styleNames: names(project.styles),
    spaceNames: names(project.spaces),
    styleSlugs: (project.styles || [])
      .map((item) => asDoc(item)?.slug)
      .filter((slug): slug is string => Boolean(slug)),
    spaceSlugs: slugs(project.spaces),
  }

  return { project: detail, images, related }
}

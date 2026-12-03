import { describe, expect, it } from 'vitest'

import { publicMediaStorage } from '@/collections/mediaStorage'
import {
  isCameraOriginal,
  needsPublicSizeBackfill,
  omitUnservedFiles,
  resolvePublicImage,
  sizeBackfillDecision,
  type PublicMediaSource,
} from '@/lib/media/publicImage'

const blob = 'https://store1.public.blob.vercel-storage.com/c4b1f910-7ff6-4ff4-a2db-335d9ef4446f'

function size(name: string, width: number, height: number, filesize: number) {
  return {
    url: `${blob}/${name}`,
    filename: name,
    width,
    height,
    filesize,
  }
}

const camera: PublicMediaSource = {
  alt: 'Armadale terrace',
  filename: 'DSC03791.jpg',
  mimeType: 'image/jpeg',
  filesize: 27_690_572,
  width: 5141,
  height: 7775,
  updatedAt: '2026-10-23T02:22:24.725Z',
  url: `${blob}/DSC03791.jpg`,
  sizes: {
    thumbnail: size('DSC03791-300x454.jpg', 300, 454, 15_576),
    square: size('DSC03791-500x500.jpg', 500, 500, 28_831),
    small: size('DSC03791-600x907.jpg', 600, 907, 52_510),
    medium: size('DSC03791-900x1361.jpg', 900, 1361, 117_573),
    large: size('DSC03791-1400x2117.jpg', 1400, 2117, 300_739),
    xlarge: size('DSC03791-1920x2904.jpg', 1920, 2904, 624_990),
    og: size('DSC03791-1200x630.jpg', 1200, 630, 91_558),
  },
}

const seedPhoto: PublicMediaSource = {
  filename: 'kew-exterior.jpg',
  mimeType: 'image/jpeg',
  filesize: 169_199,
  width: 1400,
  height: 934,
  url: '/api/media/file/kew-exterior.jpg',
  sizes: {
    thumbnail: { filename: 'kew-exterior-300x200.jpg', width: 300, height: 200, filesize: 17_862 },
    small: { filename: 'kew-exterior-600x400.jpg', width: 600, height: 400, filesize: 60_004 },
    medium: { filename: 'kew-exterior-900x600.jpg', width: 900, height: 600, filesize: 121_593 },
    large: { filename: 'kew-exterior-1400x934.jpg', width: 1400, height: 934, filesize: 201_683 },
    xlarge: { filename: null, url: null, width: null, height: null },
    og: { filename: 'kew-exterior-1200x630.jpg', width: 1200, height: 630, filesize: 156_721 },
  },
}

describe('public image variants', () => {
  it('serves media from the public Blob CDN and leaves private collections on the file route', () => {
    expect(publicMediaStorage.disablePayloadAccessControl).toBe(true)
  })

  it('uses a 600px derivative for cards and does not use the camera original', () => {
    const image = resolvePublicImage(camera, 'card')
    expect(image?.src).toContain('DSC03791-600x907.jpg')
    expect(image?.src).toContain('.public.blob.vercel-storage.com/')
    expect(image?.src).not.toContain('/DSC03791.jpg')
    expect(image?.srcSet).toContain('300w')
    expect(image?.srcSet).toContain('900w')
    expect(image?.srcSet).not.toContain('1920w')
    expect(image?.srcSet).not.toContain('/DSC03791.jpg')
  })

  it('uses 900px for a room grid and 1920px for the lightbox and hero', () => {
    expect(resolvePublicImage(camera, 'gallery')?.src).toContain('DSC03791-900x1361.jpg')
    expect(resolvePublicImage(camera, 'lightbox')?.src).toContain('DSC03791-1920x2904.jpg')
    expect(resolvePublicImage(camera, 'hero')?.src).toContain('DSC03791-1920x2904.jpg')
    expect(resolvePublicImage(camera, 'hero')?.sizes).toBe('100vw')
  })

  it('uses the social crop for Open Graph and not the original', () => {
    const image = resolvePublicImage(camera, 'og')
    expect(image?.src).toContain('DSC03791-1200x630.jpg')
    expect(image?.width).toBe(1200)
    expect(image?.height).toBe(630)
  })

  it('falls back to the largest generated size when the source is smaller than xlarge', () => {
    const hero = resolvePublicImage(seedPhoto, 'hero')
    expect(hero?.src).toContain('kew-exterior-1400x934.jpg')
    expect(hero?.src).not.toContain('/kew-exterior.jpg')
  })

  it('builds a file URL from a size filename when the stored url is empty', () => {
    const card = resolvePublicImage(seedPhoto, 'card')
    expect(card?.src.startsWith('/api/media/file/kew-exterior-600x400.jpg')).toBe(true)
  })

  it('does not publish a camera original that has no generated sizes', () => {
    const bare = { ...camera, sizes: {} }
    expect(isCameraOriginal(bare)).toBe(true)
    expect(resolvePublicImage(bare, 'card')).toBeNull()
    expect(resolvePublicImage(bare, 'lightbox')).toBeNull()
    expect(needsPublicSizeBackfill(bare)).toBe(true)
    expect(needsPublicSizeBackfill(camera)).toBe(false)
  })

  it('keeps a small original and an svg when no size is larger than the file', () => {
    const small: PublicMediaSource = {
      filename: 'icon.png',
      mimeType: 'image/png',
      filesize: 12_000,
      width: 180,
      height: 180,
      url: '/api/media/file/icon.png',
    }
    const svg: PublicMediaSource = {
      filename: '124.svg',
      mimeType: 'image/svg+xml',
      filesize: 7_887,
      url: '/api/media/file/124.svg',
    }
    expect(resolvePublicImage(small, 'card')?.src).toContain('icon.png')
    expect(resolvePublicImage(svg, 'hero')?.src).toContain('124.svg')
    expect(needsPublicSizeBackfill(small)).toBe(false)
    expect(needsPublicSizeBackfill(svg)).toBe(false)
    expect(needsPublicSizeBackfill(seedPhoto)).toBe(false)
  })

  it('uses a real size that is present and skips a size URL that is not', () => {
    const missing = new Set([
      'https://store1.public.blob.vercel-storage.com/c4b1f910-7ff6-4ff4-a2db-335d9ef4446f/DSC03791-600x907.jpg',
    ])
    const card = resolvePublicImage(omitUnservedFiles(camera, missing), 'card')
    expect(card?.src).toContain('DSC03791-900x1361.jpg')
    expect(card?.src).not.toContain('DSC03791-600x907.jpg')
    expect(card?.src).not.toContain('/api/media/file/')
    expect(card?.srcSet).not.toContain('DSC03791-600x907.jpg')
  })

  it('uses a small original when every generated size file is missing', () => {
    const ghost = omitUnservedFiles(seedPhoto, new Set([
      'kew-exterior-300x200.jpg',
      'kew-exterior-600x400.jpg',
      'kew-exterior-900x600.jpg',
      'kew-exterior-1400x934.jpg',
      'kew-exterior-1200x630.jpg',
      '/api/media/file/kew-exterior-300x200.jpg',
      '/api/media/file/kew-exterior-600x400.jpg',
      '/api/media/file/kew-exterior-900x600.jpg',
      '/api/media/file/kew-exterior-1400x934.jpg',
      '/api/media/file/kew-exterior-1200x630.jpg',
    ]))
    const card = resolvePublicImage(ghost, 'card')
    expect(card?.src).toContain('/api/media/file/kew-exterior.jpg')
    expect(card?.src).not.toContain('600x')
    expect(card?.srcSet).toBeUndefined()
  })

  it('does not publish a camera original when its generated files are missing', () => {
    const urls = Object.values(camera.sizes || {}).flatMap((file) => [
      file?.url || '',
      file?.filename || '',
    ])
    const stripped = omitUnservedFiles(camera, new Set(urls.filter(Boolean)))
    expect(resolvePublicImage(stripped, 'card')).toBeNull()
    expect(resolvePublicImage(stripped, 'lightbox')).toBeNull()
    expect(sizeBackfillDecision({ expectsSizes: true, listed: 7, missing: 7 }).reason).toBe(
      'a generated size file is missing',
    )
    expect(sizeBackfillDecision({ expectsSizes: true, listed: 0, missing: 0 }).repair).toBe(true)
    expect(sizeBackfillDecision({ expectsSizes: true, listed: 7, missing: 0 }).repair).toBe(false)
  })

  it('asks for a backfill when a normal photograph has no sizes yet', () => {
    const missing: PublicMediaSource = {
      filename: 'kew-exterior.jpg',
      mimeType: 'image/jpeg',
      filesize: 169_199,
      width: 1400,
      height: 934,
      url: '/api/media/file/kew-exterior.jpg',
      sizes: { thumbnail: { filename: null, url: null } },
    }
    expect(needsPublicSizeBackfill(missing)).toBe(true)
    expect(resolvePublicImage(missing, 'card')?.src).toContain('/kew-exterior.jpg')
  })
})

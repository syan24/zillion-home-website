/** @vitest-environment node */
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { sql } from '@payloadcms/db-postgres'

import config from '@/payload.config'
import { needsPublicSizeBackfill, resolvePublicImage } from '@/lib/media/publicImage'
import { regenerateMissingPublicSizes } from '@/lib/media/regeneratePublicSizes'

let payload: Payload
let mediaId: number | null = null

describe('new media uploads generate public sizes', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  }, 120_000)

  afterAll(async () => {
    if (mediaId == null) return
    await payload.delete({ collection: 'media', id: mediaId })
  })

  it('creates thumbnail through xlarge and the public card URL is not the original', async () => {
    const data = await sharp({
      create: {
        width: 3200,
        height: 2000,
        channels: 3,
        background: { r: 196, g: 176, b: 148 },
      },
    })
      .jpeg()
      .toBuffer()

    const created = await payload.create({
      collection: 'media',
      data: { alt: 'Size generation check' },
      file: {
        data,
        mimetype: 'image/jpeg',
        name: 'size-generation-check.jpg',
        size: data.length,
      },
    })
    mediaId = created.id

    expect(created.sizes?.thumbnail?.filename).toMatch(/size-generation-check-300x/)
    expect(created.sizes?.small?.width).toBe(600)
    expect(created.sizes?.medium?.width).toBe(900)
    expect(created.sizes?.large?.width).toBe(1400)
    expect(created.sizes?.xlarge?.width).toBe(1920)
    expect(created.filesize).toBeGreaterThan(created.sizes?.xlarge?.filesize || 0)

    const card = resolvePublicImage(created, 'card')
    const lightbox = resolvePublicImage(created, 'lightbox')
    expect(card?.src).toContain('size-generation-check-600x')
    expect(card?.src).not.toMatch(/size-generation-check\.jpg/)
    expect(lightbox?.src).toContain('size-generation-check-1920x')
    expect(lightbox?.src).not.toMatch(/size-generation-check\.jpg(\?|$)/)
  }, 60_000)

  it('regenerates missing sizes on the same row without changing alt text', async () => {
    const data = await sharp({
      create: {
        width: 2800,
        height: 1800,
        channels: 3,
        background: { r: 120, g: 96, b: 64 },
      },
    })
      .jpeg()
      .toBuffer()

    const created = await payload.create({
      collection: 'media',
      data: { alt: 'Keep this alt' },
      file: {
        data,
        mimetype: 'image/jpeg',
        name: 'backfill-check.jpg',
        size: data.length,
      },
    })

    try {
      await payload.db.drizzle.execute(sql`
        UPDATE media SET
          sizes_thumbnail_url = NULL, sizes_thumbnail_filename = NULL,
          sizes_square_url = NULL, sizes_square_filename = NULL,
          sizes_small_url = NULL, sizes_small_filename = NULL,
          sizes_medium_url = NULL, sizes_medium_filename = NULL,
          sizes_large_url = NULL, sizes_large_filename = NULL,
          sizes_xlarge_url = NULL, sizes_xlarge_filename = NULL,
          sizes_og_url = NULL, sizes_og_filename = NULL
        WHERE id = ${created.id}
      `)

      const stripped = await payload.findByID({ collection: 'media', id: created.id })
      expect(needsPublicSizeBackfill(stripped)).toBe(true)

      const result = await regenerateMissingPublicSizes(payload)
      expect(result.failed).toEqual([])
      expect(result.regenerated.map((item) => item.filename)).toContain('backfill-check.jpg')

      const restored = await payload.findByID({ collection: 'media', id: created.id })
      expect(restored.alt).toBe('Keep this alt')
      expect(restored.sizes?.small?.width).toBe(600)
      expect(resolvePublicImage(restored, 'card')?.src).toContain('backfill-check-600x')
      expect(needsPublicSizeBackfill(restored)).toBe(false)
    } finally {
      await payload.delete({ collection: 'media', id: created.id })
    }
  }, 60_000)
})

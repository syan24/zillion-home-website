import { expect, test } from '@playwright/test'

const origin = 'http://localhost:3000'

function publishedImageUrls(html: string): string[] {
  const found = new Set<string>()
  for (const match of html.matchAll(/\b(?:src|srcset)="([^"]+)"/gi)) {
    for (const part of match[1].split(',')) {
      const url = part.trim().split(/\s+/)[0]
      if (!url || url.startsWith('data:')) continue
      if (!/\.(?:jpe?g|png|webp|gif|avif)(?:\?|$)/i.test(url)) continue
      found.add(url)
    }
  }
  return [...found]
}

test.describe('public HTML cache and locale URLs', () => {
  test('marketing HTML is shared-cacheable and the header switches language by URL', async ({
    page,
    request,
  }) => {
    const home = await request.get(`${origin}/`)
    expect(home.status()).toBe(200)
    // Shared ISR window. `x-nextjs-stale-time` is the client router cache
    // (Next.js default 300) and is not this TTL. Vercel strips s-maxage
    // from the browser response; see docs/03-assumptions.md A1.
    expect(home.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    expect(home.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await home.text()).toContain('lang="en"')

    const zh = await request.get(`${origin}/zh`)
    expect(zh.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    expect(zh.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await zh.text()).toContain('lang="zh-CN"')

    const redirect = await request.get(`${origin}/projects`, {
      headers: { cookie: 'locale=zh' },
      maxRedirects: 0,
    })
    expect(redirect.status()).toBe(307)
    expect(redirect.headers()['cache-control']).toContain('private')
    expect(redirect.headers()['location']).toBe('/zh/projects')

    const stayed = await request.get(`${origin}/zh`, {
      headers: { cookie: 'locale=en' },
    })
    expect(stayed.status()).toBe(200)
    expect(stayed.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await stayed.text()).toContain('lang="zh-CN"')

    const admin = await request.get(`${origin}/admin`)
    expect(admin.headers()['cache-control']).toContain('no-store')

    const swms = await request.get(`${origin}/swms`)
    expect(swms.headers()['cache-control']).toContain('no-store')

    const privacy = await request.get(`${origin}/privacy`)
    expect(privacy.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    expect(privacy.headers()['x-nextjs-cache']).toBe('HIT')

    const projects = await request.get(`${origin}/projects`)
    expect(projects.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    expect(projects.headers()['x-nextjs-cache']).toBe('HIT')
    const listing = await projects.text()
    // Sized files, never the unsized camera name. Blob CDN when a token is set;
    // the local file route otherwise. Every published URL has to answer as an image.
    expect(listing).toContain('600x')
    expect(listing).not.toContain('DSC03791.jpg')
    expect(
      listing.includes('public.blob.vercel-storage.com') || listing.includes('/api/media/file/'),
    ).toBe(true)
    const imageUrls = publishedImageUrls(listing)
    expect(imageUrls.length).toBeGreaterThan(0)
    for (const src of imageUrls) {
      const absolute = src.startsWith('http') ? src : `${origin}${src}`
      const image = await request.get(absolute)
      expect(image.status(), src).toBe(200)
      expect(image.headers()['content-type'] || '', src).toMatch(/^image\//)
    }

    const room = await request.get(`${origin}/projects?view=room`)
    expect(room.status()).toBe(200)
    expect(room.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    expect(room.headers()['cache-control']).not.toContain('no-store')
    const roomAgain = await request.get(`${origin}/projects?view=room`)
    expect(roomAgain.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await roomAgain.text()).toContain('lang="en"')

    const swapped = await request.get(
      `${origin}/projects?type=residential-construction&view=room`,
    )
    expect(swapped.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    const swappedAgain = await request.get(
      `${origin}/projects?view=room&type=residential-construction`,
    )
    expect(swappedAgain.headers()['x-nextjs-cache']).toBe('HIT')

    const zhType = await request.get(`${origin}/zh/projects?type=custom-joinery`)
    expect(zhType.headers()['cache-control']).toBe(
      's-maxage=3600, stale-while-revalidate=31532400',
    )
    const zhTypeAgain = await request.get(`${origin}/zh/projects?type=custom-joinery`)
    expect(zhTypeAgain.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await zhTypeAgain.text()).toContain('lang="zh-CN"')

    await page.goto(`${origin}/projects`)
    await page.getByRole('link', { name: 'By Room', exact: true }).click()
    await expect(page).toHaveURL(/\/projects\?view=room/)
    await expect(page.getByRole('link', { name: 'By Room', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await page.getByRole('link', { name: 'By Project', exact: true }).click()
    await expect(page).toHaveURL(/\/projects\?view=project/)
    await expect(page.getByRole('link', { name: 'By Project', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await page.goto(`${origin}/projects?style=modern&view=room`)
    await page.locator('nav a[href="/projects"]').click()
    await expect(page).toHaveURL(`${origin}/projects`)
    await expect(page.getByRole('link', { name: 'By Project', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await page.goto(`${origin}/`)
    await page.locator('button[aria-label="切换到中文"]:visible').click()
    await expect(page).toHaveURL(`${origin}/zh`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(page.locator('nav a[href="/zh/projects"]')).toBeVisible()

    await page.locator('button[aria-label="Switch to English"]:visible').click()
    await expect(page).toHaveURL(`${origin}/`)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('nav a[href="/projects"]')).toBeVisible()
  })
})

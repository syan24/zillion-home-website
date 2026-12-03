import { expect, test } from '@playwright/test'

const origin = 'http://localhost:3000'

test.describe('public HTML cache and locale URLs', () => {
  test('marketing HTML is shared-cacheable and the header switches language by URL', async ({
    page,
    request,
  }) => {
    const home = await request.get(`${origin}/`)
    expect(home.status()).toBe(200)
    expect(home.headers()['cache-control']).toContain('s-maxage=3600')
    expect(home.headers()['x-nextjs-cache']).toBe('HIT')
    expect(await home.text()).toContain('lang="en"')

    const zh = await request.get(`${origin}/zh`)
    expect(zh.headers()['cache-control']).toContain('s-maxage=3600')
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

    const projects = await request.get(`${origin}/projects`)
    const listing = await projects.text()
    expect(listing).toContain('public.blob.vercel-storage.com')
    expect(listing).toContain('600x')
    expect(listing).not.toContain('DSC03791.jpg')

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

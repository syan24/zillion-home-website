import PageTemplate, { generateMetadata as generateEnMetadata } from '../../(en)/[slug]/page'
import { setRequestLocale } from '@/i18n/getLocale'

const home = { params: Promise.resolve({ slug: 'home' }) }

export default async function ZhHomePage() {
  setRequestLocale('zh')
  return PageTemplate(home)
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata(home)
}

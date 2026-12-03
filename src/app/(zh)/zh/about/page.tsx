import AboutPage, { generateMetadata as generateEnMetadata } from '../../../(en)/about/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return AboutPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

import ServicesPage, { generateMetadata as generateEnMetadata } from '../../../(en)/services/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return ServicesPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

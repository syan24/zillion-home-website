import TermsPage, { generateMetadata as generateEnMetadata } from '../../../(en)/terms/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return TermsPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

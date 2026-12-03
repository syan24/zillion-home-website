import PrivacyPage, { generateMetadata as generateEnMetadata } from '../../../(en)/privacy/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return PrivacyPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

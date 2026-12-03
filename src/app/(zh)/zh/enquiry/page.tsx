import EnquiryPage, { generateMetadata as generateEnMetadata } from '../../../(en)/enquiry/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return EnquiryPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

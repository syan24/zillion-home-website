import ProjectsPage, { generateMetadata as generateEnMetadata } from '../../../(en)/projects/page'
import { setRequestLocale } from '@/i18n/getLocale'

export default async function Page() {
  setRequestLocale('zh')
  return ProjectsPage()
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateEnMetadata()
}

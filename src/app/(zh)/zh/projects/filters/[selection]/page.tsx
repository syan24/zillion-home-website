import { notFound } from 'next/navigation'

import { setRequestLocale } from '@/i18n/getLocale'
import { parseProjectFilterSelection } from '@/i18n/paths'
import {
  ProjectsPageScreen,
  generateMetadata as generateProjectsMetadata,
} from '../../../../../(en)/projects/page'

// Same ISR window as `/zh/projects`. See the English filter page.
export const dynamic = 'force-static'
export const revalidate = 3600

type Args = {
  params: Promise<{ selection: string }>
}

export default async function Page({ params }: Args) {
  setRequestLocale('zh')
  const { selection } = await params
  const parsed = parseProjectFilterSelection(selection)
  if (!parsed) notFound()
  return ProjectsPageScreen({ params: parsed })
}

export async function generateMetadata() {
  setRequestLocale('zh')
  return generateProjectsMetadata()
}

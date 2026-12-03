import { notFound } from 'next/navigation'

import { parseProjectFilterSelection } from '@/i18n/paths'
import { ProjectsPageScreen, generateMetadata as generateProjectsMetadata } from '../../page'

// A dynamic segment is rendered on demand. `draftMode()` in the marketing layout
// would otherwise make that request private and uncached. Force the same ISR
// window as `/projects`. Unknown selections are still generated on first visit.
export const dynamic = 'force-static'
export const revalidate = 3600

type Args = {
  params: Promise<{ selection: string }>
}

export default async function Page({ params }: Args) {
  const { selection } = await params
  const parsed = parseProjectFilterSelection(selection)
  if (!parsed) notFound()
  return ProjectsPageScreen({ params: parsed })
}

export async function generateMetadata() {
  return generateProjectsMetadata()
}

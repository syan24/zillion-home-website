import { ProjectsPageScreen } from '../../../../(en)/projects/page'
import { setRequestLocale } from '@/i18n/getLocale'

export const dynamic = 'force-dynamic'

type Args = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function Page({ searchParams }: Args) {
  setRequestLocale('zh')
  return ProjectsPageScreen({ params: await searchParams })
}

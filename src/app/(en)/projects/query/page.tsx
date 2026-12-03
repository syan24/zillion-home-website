import { ProjectsPageScreen } from '../page'

export const dynamic = 'force-dynamic'

type Args = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function Page({ searchParams }: Args) {
  return ProjectsPageScreen({ params: await searchParams })
}

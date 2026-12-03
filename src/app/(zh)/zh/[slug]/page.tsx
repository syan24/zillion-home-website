import PageTemplate, {
  generateMetadata as generateEnMetadata,
  generateStaticParams,
} from '../../../(en)/[slug]/page'
import { setRequestLocale } from '@/i18n/getLocale'

type Args = { params: Promise<{ slug?: string }> }

export { generateStaticParams }

export default async function Page(props: Args) {
  setRequestLocale('zh')
  return PageTemplate(props)
}

export async function generateMetadata(props: Args) {
  setRequestLocale('zh')
  return generateEnMetadata(props)
}

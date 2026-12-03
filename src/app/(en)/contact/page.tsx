import { redirect } from 'next/navigation'

import { getRequestLocale } from '@/i18n/getLocale'
import { withLocale } from '@/i18n/paths'

export default function ContactPage() {
  redirect(withLocale(getRequestLocale(), '/enquiry'))
}

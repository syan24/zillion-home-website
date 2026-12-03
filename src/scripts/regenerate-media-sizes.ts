import { getPayload } from 'payload'
import config from '@payload-config'

import { regenerateMissingPublicSizes } from '@/lib/media/regeneratePublicSizes'

/**
 * Backfill for Media rows whose public size files are missing.
 * A row that already has size filenames is included when those files are not
 * on disk or in Vercel Blob. Does not change alt, caption, or which file a
 * page points at.
 *
 * Do not point this at the production Neon database from a laptop.
 * Run it where that database is already the deployment environment.
 */
function refuseAdHocProductionDatabase() {
  const databaseUrl = process.env.DATABASE_URL || ''
  const onVercel = process.env.VERCEL === '1'
  if (!onVercel && /neon\.tech/i.test(databaseUrl)) {
    throw new Error(
      'Refusing to regenerate media sizes against a Neon database outside Vercel. Run pnpm media:sizes in the deployment environment.',
    )
  }
}

try {
  refuseAdHocProductionDatabase()
  const payload = await getPayload({ config })
  const result = await regenerateMissingPublicSizes(payload)
  console.log(
    `media sizes: regenerated ${result.regenerated.length}, skipped ${result.skipped}, failed ${result.failed.length}`,
  )
  for (const item of result.regenerated) {
    console.log(`  regenerated ${item.filename}`)
  }
  for (const item of result.failed) {
    console.error(`  failed ${item.filename}: ${item.message}`)
  }
  process.exit(result.failed.length ? 1 : 0)
} catch (error) {
  console.error(error)
  process.exit(1)
}

import { postgresAdapter } from '@payloadcms/db-postgres'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Enquiries } from './collections/Enquiries'
import { EnquiryFiles } from './collections/EnquiryFiles'
import { Media } from './collections/Media'
import { publicMediaStorage } from './collections/mediaStorage'
import { Pages } from './collections/Pages'
import { ProjectImages } from './collections/ProjectImages'
import { ProjectSWMS } from './collections/ProjectSWMS'
import { Projects } from './collections/Projects'
import { SiteAttendance } from './collections/SiteAttendance'
import { SiteSafetyReports } from './collections/SiteSafetyReports'
import { Spaces } from './collections/Spaces'
import { Styles } from './collections/Styles'
import { SWMSAcknowledgements } from './collections/SWMSAcknowledgements'
import { SWMSDocumentConfirmations } from './collections/SWMSDocumentConfirmations'
import { SWMSDocuments } from './collections/SWMSDocuments'
import { SWMSFiles } from './collections/SWMSFiles'
import { SWMSTemplates } from './collections/SWMSTemplates'
import { SWMSVersions } from './collections/SWMSVersions'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { EnquiryNotifications } from './globals/EnquiryNotifications'
import { EnquiryPage } from './globals/EnquiryPage'
import { ProjectsPage } from './globals/ProjectsPage'
import { plugins } from './plugins'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      // The `BeforeLogin` component renders a message that you see while logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeLogin: ['@/components/BeforeLogin'],
      // The `BeforeDashboard` component renders the 'welcome' block that you see after logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeDashboard: ['@/components/BeforeDashboard'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  localization: {
    locales: [
      { label: 'English', code: 'en' },
      { label: '中文', code: 'zh' },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  collections: [
    Pages,
    Media,
    EnquiryFiles,
    Enquiries,
    Users,
    Projects,
    Styles,
    Spaces,
    ProjectImages,
    SWMSFiles,
    SWMSTemplates,
    ProjectSWMS,
    SWMSVersions,
    SWMSDocuments,
    SWMSAcknowledgements,
    SWMSDocumentConfirmations,
    SiteAttendance,
    SiteSafetyReports,
  ],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer, ProjectsPage, EnquiryPage, EnquiryNotifications],
  plugins: [
    ...plugins,
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      // Keep prefix and _objectKey in the schema even when the token is unset,
      // so local migrations match production (where the plugin is enabled).
      alwaysInsertFields: true,
      collections: {
        // Public photographs. See mediaStorage.ts. Enquiry files and SWMS
        // files stay on the Payload file route.
        media: publicMediaStorage,
        'enquiry-files': {
          prefix: 'enquiry-files/',
        },
        'swms-files': {
          prefix: 'swms-files/',
        },
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      clientUploads: true,
    }),
  ],
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (req.user) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [],
  },
})

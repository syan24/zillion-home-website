# Stage 2 CMS and demo seed

Status: Stage 2 content path

Primary marketing pages are Payload Pages. Admins edit them in **Pages**, plus **Header** and **Footer**. A fresh database does not show the Zillion Home design until `pnpm seed:demo` has run, or until a Vercel deploy runs with `SEED_DEMO=true`.

Until that seed exists, Home, About and Services still render the previous hardcoded fallbacks. Privacy and Terms render the same first-version text from the interface dictionary until their Pages documents have a layout. A published CMS page replaces the fallback. Deleting the page, or saving it with no hero and no blocks, brings the fallback back.

## What admin can edit

| Surface | Where | Notes |
| --- | --- | --- |
| Home | Pages → Home | Builder hero (headline, copy, badge, hero image, enquiry link) plus layout blocks |
| About | Pages → About | Page intro, prose, checklist, CTA. The capabilities list is not part of the page |
| Services | Pages → Services | Intro, service sections with anchors, process, joinery feature, CTA |
| Header navigation | Globals → Header | Primary links can include dropdown children. Our Services holds Residential, Commercial, and Custom Joinery. The beige **Start an Enquiry** button stays in code and always goes to `/enquiry` |
| Footer | Globals → Footer | Blurb, tagline, location, service links, company links |
| Images | Media, then the upload field on the hero or block | Replace the file in Media, or choose a different image on the block. Home 02 (“What makes us different”) still uses `feature-interior.jpg` and `trust-qualified.jpg`; those files are also used on Home 01 and About. No other seed photo shows drawings or an early design conversation, so the seed leaves them. Replace either card in Pages → Home |
| Privacy Policy and Terms of Service | Pages → Privacy Policy (`privacy`) and Terms of Service (`terms`) | English and 中文 on the same document. See `docs/17-cms-editorial-fields.md` |

Marketing blocks (group **Marketing** in the layout editor):

- Page intro
- Service cards
- Split feature
- Process
- Category bar
- CTA band
- Prose section
- Capability list
- Service details

Hero and section images are Media uploads. Alt text can be set on the media item or overridden on that placement.

Service anchors (`residential`, `commercial`, `joinery`) keep `/services#…` links working and are the project-type filters behind View Related Project (`/projects?view=project&type=residential`, and the same for `commercial` and `joinery`). Edit the anchor if you change those hashes, and update the header and footer links to match. Interior Fit-out is not a promoted service.

## Live preview

Pages is the only collection with live preview. The eye icon (and the separate Preview link) opens the public page inside the admin, including unpublished drafts.

| Page slug | Preview opens |
| --- | --- |
| `home` | `/` |
| `about` | `/about` |
| `services` | `/services` |
| any other slug | `/that-slug` |

The admin locale (English or 中文) is sent with the preview. Chinese preview opens `/zh…`. English preview stays on the unprefixed path. The same `locale` cookie is set, so the public site in that browser keeps the language until the header control changes it. Draft preview bypasses the shared HTML cache.

`PREVIEW_SECRET` must be set. Preview requests without a matching secret are rejected. You must be logged into the admin.

Projects, SWMS, and the Header and Footer globals do not have live preview. Edit those, then preview a page that shows them.

## Admin on a phone

`/admin` is usable at a phone width (about 375px). Open the menu from the header to reach collections. On a page document, the form and the live preview stack vertically instead of sitting side by side. Publish and the preview toggle stay on the document controls. Wider screens keep the side-by-side preview.

## Still owned by code

These are intentionally not CMS pages in this stage:

| Surface | Why it stays in code |
| --- | --- |
| Enquiry form (`/enquiry`) | Stays in code, not a CMS page. Submissions are saved. See `docs/14-stage-4-enquiry.md` |
| `/contact` | Redirects to `/enquiry` |
| Projects listing (`/projects`) | Stage 3 library. See `docs/13-stage-3-projects-and-locales.md` |
| Header enquiry button | Always the beige enquiry style, always `/enquiry` |
| EN / 中文 toggle | Sets a `locale` cookie and switches marketing copy between English and Simplified Chinese. See `docs/03-assumptions.md` A1 |
| Process and category icons | Chosen by item order. Labels are editable; the SVG set is not |
| SWMS worker flow | Stages 5–6. Demo records come from the same seed |

Page title, hero, marketing blocks, SEO text, and header/footer labels are Payload-localised (`en` and `zh`). `pnpm seed:demo` fills Chinese when that locale is still empty, and clears the four old bilingual subtitle lines on English pages. It does not overwrite Chinese copy an admin has already saved.

The About hero photo is a construction site. An earlier hotlink labelled “Construction team at work” pointed at an office photograph, so the seed does not use that file.

The homepage hero uses a dusk architectural photograph with a dark left-to-right overlay so the white headline and paragraph stay readable on the photo.

## Demo seed

`pnpm seed:demo` is idempotent for pages and records:

- creates published Home, About, Services, Privacy, and Terms pages only when that slug does not already exist. Privacy and Terms with an empty layout are filled once. A saved layout is left alone
- fills Header and Footer only when `contentSeeded` is still false (the first empty seed). A later empty field is left empty
- runs the existing SWMS demo (Rosebery Residence, Linfield House, Marrickville Duplex)
- uploads stock images from `src/seed/assets` (marketing images and portfolio images)

Running it again does **not** overwrite pages, navigation, footer copy, project records, project-image rows, enquiry form fields, or SWMS records an admin has changed. Migration `20261123_150100_editor_content_baseline` is the one-off that still rewrites known pre-feedback sentences. Its down migration restores the placeholder column and seed-lock columns only; it does not put the old sentences back. To re-seed a whole page from the current defaults, delete that page in admin and run `pnpm seed:demo` again. Rolling back the schema migration and reapplying it does not repeat the content correction, because that is a separate migration name.

### Media files

A Media row whose filename already exists is not treated as success by itself. The seed re-uploads that file in place (`overwriteExistingFiles: true`) when any of these are true:

- the row has no usable URL
- the URL is local-only (localhost, a `file:` path, or `/media/...` on the build disk) and `BLOB_READ_WRITE_TOKEN` is set
- `filesize` is missing or 0
- the token is set and the Vercel Blob API does not have the object (the check is `head` with `BLOB_READ_WRITE_TOKEN`, on the Blob URL stored on the Media document, or on the `prefix` / `_objectKey` / filename path that `/api/media/file/<filename>` reads)
- `GET /api/media/file/<filename>` on this deployment’s server URL returns 404 and Blob does not already have the object

The same Media id is kept, so pages and project images do not need to be deleted. A file is left alone when it is actually healthy: non-zero size, a usable URL, and the bytes are reachable. A different filesize is kept for every seed filename, including `hero-house.jpg`, when that file answers. Missing or 404 files are re-uploaded onto the same row.

An anonymous GET of the public Blob CDN is not used as proof. That URL can keep serving a cached 404 immediately after a successful upload. The file route itself asks the Blob API with the token, and the seed does the same.

This repairs orphan rows. A previous deploy can insert Media documents whose files never reached Vercel Blob (no token, or the file only existed on the build machine). The filename is then already in Media, so an older seed skipped the upload forever and `/api/media/file/<filename>` kept returning 404. The next deploy with `SEED_DEMO=true` and a Blob token re-uploads those files. This repository change does not itself update the live site; Production is fixed when that deploy finishes.

`pnpm seed:swms` still seeds only the SWMS demo. It does not repair website images.

### Public image sizes

Payload generates `thumbnail`, `square`, `small`, `medium`, `large`, `xlarge`, and `og` when an image is uploaded. `sharp` is passed in `payload.config.ts`, including for browser uploads that land in Vercel Blob first. The public site uses those files: cards use the smallest size at least 600px wide, room grids 900px, half-width photos 1400px, and heroes and the lightbox 1920px. The camera original stays in Media for Admin and for an explicit gallery download. A photograph whose long edge is over 2400px, or whose file is over 1.5MB, is not used on a public page when no generated size is stored.

With `BLOB_READ_WRITE_TOKEN`, the `media` collection sets `disablePayloadAccessControl`. Reads then return the public Blob CDN URL (`https://<store>.public.blob.vercel-storage.com/...`) for the original and for each size. The browser does not load those images through `/api/media/file`. A 404 from that Media route is expected while the Blob token is set. The seed still leaves the file alone when the Blob API `head` call succeeds. Enquiry files and SWMS files are unchanged: enquiry files are not in the public library, and SWMS PDFs are still opened through `/swms/[token]/files/[accessToken]`.

`disablePayloadAccessControl` builds each public size URL from the filename stored on the Media row. That URL is emitted even when the Blob object was never uploaded. Public pages drop a size URL that the visitor would receive as 404 and use another stored size, or the original when that original is not a camera file (over 1.5MB or a long edge over 2400px). A camera original is not put on the public page until a real size file exists.

The seed does not replace a healthy original with the seed asset. When the original is healthy but a listed size file is missing, the seed generates sizes from the bytes already stored on that Media id. Run the same backfill for every Media row, including editor uploads that are not seed files:

```bash
pnpm media:sizes
```

Rows that already have size filenames are included when those files are missing. The command writes the missing sizes onto the same Media id and uploads them to Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set. It does not change alt text, captions, or which image a page uses. It is safe to run again. It is not part of the Vercel build. Do not point it at the production Neon database from a laptop. Run it in an environment that already has that database and, for Blob files, `BLOB_READ_WRITE_TOKEN`. The command refuses a Neon URL when `VERCEL` is not `1`. After it finishes, save any project in Admin, or wait for the one-hour ISR window, so public HTML picks up the new size URLs. Until that revalidation, pages keep showing a file that already exists.

### Local

```bash
pnpm seed:demo
```

`SEED_DEMO` is not required for this command. Leave it unset in local `.env` so a normal build does not seed.

### Vercel Preview and Production

The project owner has asked for demo data on Preview and Production after each deploy. The app uses the deployment’s existing `DATABASE_URL`. Do not add a second production database URL for seeding.

1. In the Vercel project, set `SEED_DEMO` to `true` for **Preview** and **Production**.
2. Set `BLOB_READ_WRITE_TOKEN` in those environments and make it available at **build** time. The seed runs during `vercel-build`, before the new deployment is serving traffic. `seed:demo:deploy` exits with an error if `SEED_DEMO=true` and the token is missing or not a `vercel_blob_rw_...` token, so the build cannot create more Media rows whose files only exist on the build machine.
3. Use the default build, or set the build command to `pnpm ci`.

Both `pnpm ci` and `vercel-build` run:

```bash
pnpm payload migrate && pnpm seed:demo:deploy && pnpm build
```

`seed:demo:deploy` seeds only when `SEED_DEMO=true`. Any other value, including empty, skips the seed and the deploy continues. A failed seed fails the deploy. With `SEED_DEMO=true`, a missing Blob token also fails the deploy.

Header and footer labels are cached with `unstable_cache` and no expiry. That cache survives a Vercel deploy, and the seed writes those globals with revalidation turned off. The cache key includes the deployment id, so the new deployment reads Postgres after this seed instead of the previous deployment’s header or footer. A seed that leaves an already-correct footer label unchanged still picks up that label, because the previous deployment’s cache entry is no longer used.

One Production redeploy with `SEED_DEMO=true` and the Blob token re-uploads broken seed files, including `service-residential.jpg` and the Kew and Armadale portfolio images, without deleting pages or project records. After that deploy, the public Blob URL for those files should return 200. Public Media no longer serves those bytes from `/api/media/file/<filename>` while the Blob token is set; that route staying on 404 is expected. Enquiry files and SWMS files still use their own file routes. Do not treat the live site as fixed until that deploy has finished.

If the Vercel project overrides the build command and does not call `pnpm ci` or `vercel-build`, add `pnpm seed:demo:deploy` after `pnpm payload migrate`.

### Disable

Remove `SEED_DEMO` or set it to anything other than `true`, then redeploy. Existing rows stay. Later deploys will not insert missing demo rows until the flag is turned back on.

### Demo URLs

- `/` Home
- `/about`
- `/services`
- `/enquiry` saves an enquiry. See `docs/14-stage-4-enquiry.md`
- `/contact` redirects to `/enquiry`
- `/swms` project list, after the SWMS portion of the seed
- `/projects` project library (Stage 3)

## Assumptions

See `docs/03-assumptions.md` section G.
